"use client";
// The page attendees open from the QR code on their phones.
import { useEffect, useState } from "react";

const EMPTY = { name: "", city: "", role: "", skills: "", hobby: "", about: "" };

// Tap-to-fill suggestions. Edit these lists to match your audience.
const SUGGEST = {
  city: ["Mohali", "Chandigarh", "Panchkula", "Himachal", "Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Delhi", "Noida", "Gurugram", "Indore", "Bhopal", "Pune", "Bengaluru"],
  role: ["iOS developer", "UI/UX designer", "Laravel developer", "Node.js developer", "React developer", "Project manager", "DevOps engineer", "Full-stack developer", "Mobile developer", "QA engineer", "Manager"],
  skills: ["iOS", "Swift", "Figma", "UI/UX design", "Laravel", "PHP", "Node.js", "React", "Next.js", "JavaScript", "Project management", "Agile / Scrum", "DevOps", "AWS", "Docker", "Flutter", "MySQL", "MongoDB", "Python", "LangChain"],
  hobby: ["Cricket", "Music", "Travel", "Gaming", "Reading", "Cooking", "Photography", "Movies", "Fitness", "Chess"],
  about: ["Learning AI from scratch", "Want to build an AI chatbot", "Want to use AI in my daily work","Looking for a job", "Want to add AI to my product", "Looking for a hackathon team"],
};

const splitList = (text) => text.split(",").map((s) => s.trim()).filter(Boolean);

// One row of suggestion chips under a field.
// multi=false: tapping replaces the value. multi=true: tapping adds/removes it from a comma list.
function Chips({ options, value, onChange, multi = false, max }) {
  const picked = multi ? splitList(value).map((s) => s.toLowerCase()) : [value.trim().toLowerCase()];
  function tap(option) {
    if (!multi) return onChange(option);
    const list = splitList(value);
    const has = list.some((s) => s.toLowerCase() === option.toLowerCase());
    const next = has ? list.filter((s) => s.toLowerCase() !== option.toLowerCase()) : [...list, option];
    onChange(next.join(", ").slice(0, max));
  }
  return (
    <div className="chips">
      {options.map((o) => {
        const on = picked.includes(o.toLowerCase());
        return (
          <button key={o} type="button" className={on ? "chip on" : "chip"} aria-pressed={on} onClick={() => tap(o)}>
            {o}
          </button>
        );
      })}
    </div>
  );
}
const STORAGE_KEY = "room-gpt-profile";

function deviceId() {
  let id = localStorage.getItem("room-gpt-id");
  if (!id) {
    // crypto.randomUUID only exists on HTTPS/localhost; phones testing over
    // http://<laptop-ip> don't have it, so fall back to Math.random.
    id = globalThis.crypto?.randomUUID?.() ??
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem("room-gpt-id", id);
  }
  return id;
}

// Download link for the workshop slides (public/How-AI-Works.pdf).
function SlidesLink({ compact = false }) {
  return (
    <div className={`slides-wrap ${compact ? "compact" : ""}`}>
      <a className="slides" href="/How-AI-Works.pdf" download="How-AI-Works.pdf">
        <span className="slides-icon" aria-hidden="true">PDF</span>
        <span>
          <b>Download the slides</b>
          <small>How AI Works · 19 MB</small>
        </span>
      </a>
      <a className="slides-web" href="/deck/index.html" target="_blank" rel="noopener">
        Or open the web version of the deck
      </a>
    </div>
  );
}

// After joining: the 3 people whose embeddings are closest to yours.
function Matches() {
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/match?id=${encodeURIComponent(deviceId())}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not find matches.");
      setMatches(data.matches);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(load, 1500); // give the vector DB a moment to index a fresh profile
    return () => clearTimeout(t);
  }, []);

  return (
    <section className="matches">
      <h2>People most like you</h2>
      <p className="matches-sub">Found by comparing your embedding with everyone else's. No AI chat involved, just vector search.</p>
      {error && <p className="error">{error}</p>}
      {matches && matches.length === 0 && <p className="matches-empty">You're one of the first here. Check again when more people have joined.</p>}
      {matches && matches.length > 0 && (
        <ol className="match-list">
          {matches.map((m) => (
            <li key={m.name}>
              <div className="match-top">
                <b>{m.name}</b>
                <span className="match-score">{Math.round(m.score * 100)}% similar</span>
              </div>
              <span className="match-meta">{m.role} · {m.city}</span>
              {m.skills && <span className="match-skills">{m.skills}</span>}
            </li>
          ))}
        </ol>
      )}
      <button className="btn btn-light" onClick={load} disabled={loading}>{loading ? "Searching…" : "Search again"}</button>
    </section>
  );
}

export default function JoinPage() {
  const [form, setForm] = useState(EMPTY);
  const [joined, setJoined] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved) {
        setForm({ ...EMPTY, ...saved });
        setJoined(true);
      }
    } catch {}
  }, []);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const put = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deviceId(), profile: form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Saving failed. Try again.");
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
      setJoined(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (joined) {
    return (
      <main className="join">
        <div className="tag">
          <div className="tag-head">
            <div className="tag-hello">Hello</div>
            <div className="tag-sub">my name is</div>
          </div>
          <div className="tag-body">
            <p className="joined-name">{form.name}</p>
            <p className="joined-meta">{form.role}, {form.city}</p>
            <p style={{ margin: "0 0 14px", textAlign: "center" }}>
              You are in the room. Look at the big screen and find your name tag.
            </p>
            <button className="btn btn-ghost" onClick={() => setJoined(false)}>Edit my details</button>
          </div>
        </div>
        <SlidesLink />
        <Matches />
        <p className="join-note">
          Your details are turned into an embedding and saved in a vector database for this session only.
          Everything is deleted when the session ends.
        </p>
      </main>
    );
  }

  return (
    <main className="join">
      <SlidesLink compact />
      <p className="join-intro">
        <strong>Join the room.</strong> Fill this in and the AI on the big screen will know who is here.
        Share only what you are happy for the room to see.
      </p>
      <form className="tag" onSubmit={submit}>
        <div className="tag-head">
          <div className="tag-hello">Hello</div>
          <div className="tag-sub">my name is</div>
        </div>
        <div className="tag-body">
          {error && <p className="error" role="alert">{error}</p>}
          <label className="field">
            <span className="sr-only">Your name</span>
            <input className="name-input" value={form.name} onChange={set("name")} maxLength={40} required placeholder="Your name" autoComplete="name" />
          </label>
          <div className="field">
            <label>
              <span>City</span>
              <input value={form.city} onChange={set("city")} maxLength={40} required placeholder="Type or tap one below" />
            </label>
            <Chips options={SUGGEST.city} value={form.city} onChange={put("city")} />
          </div>
          <div className="field">
            <label>
              <span>What do you do?</span>
              <input value={form.role} onChange={set("role")} maxLength={60} required placeholder="Type or tap one below" />
            </label>
            <Chips options={SUGGEST.role} value={form.role} onChange={put("role")} />
          </div>
          <div className="field">
            <label>
              <span>Skills <small>(tap as many as you like)</small></span>
              <input value={form.skills} onChange={set("skills")} maxLength={160} required placeholder="React, Python, Figma…" />
            </label>
            <Chips options={SUGGEST.skills} value={form.skills} onChange={put("skills")} multi max={160} />
          </div>
          <div className="field">
            <label>
              <span>Hobby <small>(optional)</small></span>
              <input value={form.hobby} onChange={set("hobby")} maxLength={100} placeholder="Cricket, music, trekking…" />
            </label>
            <Chips options={SUGGEST.hobby} value={form.hobby} onChange={put("hobby")} multi max={100} />
          </div>
          <div className="field">
            <label>
              <span>Anything else? <small>(optional)</small></span>
              <textarea value={form.about} onChange={set("about")} maxLength={240} placeholder="What you want to build with AI, or what you're looking for" />
            </label>
            <Chips options={SUGGEST.about} value={form.about} onChange={put("about")} multi max={240} />
          </div>
          <button className="btn" disabled={saving}>{saving ? "Joining…" : "Join the room"}</button>
        </div>
      </form>
      <p className="join-note">Don't add your phone number, email or anything private.</p>
    </main>
  );
}

"use client";
// Shared pieces of the projector screens: /stage (join) and /ask (Q&A).
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

// Same idea in three languages: embeddings match meaning, not words or script.
// The first ones match this audience: iOS, Figma/design, Laravel, Node, React, PMs and DevOps.
export const SAMPLES = [
  { lang: "EN", q: "Who knows iOS or Swift?" },
  { lang: "EN", q: "Who knows React or Next.js?" },
  { lang: "EN", q: "Who works with Laravel or PHP?" },
  { lang: "EN", q: "Who here builds backends with Node.js?" },
  { lang: "EN", q: "Find me a designer who uses Figma" },
  { lang: "EN", q: "Who are the project managers in this room?" },
  { lang: "EN", q: "Who can help me with DevOps or deploying on AWS?" },
  { lang: "EN", q: "Build me a team for a mobile app: an iOS developer, a designer, a backend developer and a project manager" },
  { lang: "हिं", q: "इस कमरे में किसको React आता है?" },
  { lang: "हिं", q: "Laravel में कौन काम करता है?" },
  { lang: "हिं", q: "कौन Figma में डिज़ाइन करता है?" },
  { lang: "ਪੰ", q: "ਕੌਣ iOS ਜਾਂ ਮੋਬਾਈਲ ਐਪਸ ਬਣਾਉਂਦਾ ਹੈ?" },
  { lang: "ਪੰ", q: "ਕਿਸਨੂੰ ਡਿਜ਼ਾਈਨ ਜਾਂ Figma ਆਉਂਦਾ ਹੈ?" },
  { lang: "ਪੰ", q: "ਇਸ ਕਮਰੇ ਵਿੱਚ ਪ੍ਰੋਜੈਕਟ ਮੈਨੇਜਰ ਕੌਣ ਹੈ?" },
  { lang: "EN", q: "Who here is from Mohali or Chandigarh?" },
  { lang: "ਪੰ", q: "ਹਿਮਾਚਲ ਤੋਂ ਕੌਣ ਆਇਆ ਹੈ?" },
  { lang: "EN", q: "Who wants to build an AI chatbot?" },
  { lang: "EN", q: "Which cities are people from?" },
  { lang: "हिं", q: "किसको क्रिकेट खेलना पसंद है?" },
  // Not in anyone's profile: with RAG on, the AI should say it doesn't know.
  { lang: "EN", q: "Who in this room has been to Mars?" },
];

// ---------- Data hooks ----------

/** The join page's address, and a QR code for it. */
export function useJoinUrl() {
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  useEffect(() => {
    const u = process.env.NEXT_PUBLIC_JOIN_URL || `${window.location.origin}/`;
    setUrl(u);
    QRCode.toDataURL(u, { margin: 1, width: 720, color: { dark: "#15193B", light: "#FFFFFF" } }).then(setQr);
  }, []);
  return { url, qr, short: url.replace(/^https?:\/\//, "").replace(/\/$/, "") };
}

/** Everyone in the vector DB, refreshed every 4 seconds. */
export function usePeople() {
  const [people, setPeople] = useState([]);
  const [store, setStore] = useState("");
  const [fresh, setFresh] = useState(new Set());
  const seen = useRef(null);
  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const res = await fetch("/api/people", { cache: "no-store" });
        const data = await res.json();
        if (stop || !res.ok) return;
        const keys = data.people.map((p) => p.id);
        if (seen.current) setFresh(new Set(keys.filter((k) => !seen.current.has(k))));
        seen.current = new Set(keys);
        setPeople(data.people);
        setStore(data.store);
      } catch {}
    }
    load();
    const timer = setInterval(load, 4000);
    return () => { stop = true; clearInterval(timer); };
  }, []);
  return { people, store, fresh };
}

// ---------- QR card ----------

export function QRCard({ url, qr, short, size = "big" }) {
  return (
    <div className={`qrcard ${size}`}>
      <div className="qrcard-band">Join the room</div>
      <div className="qrcard-body">
        {qr ? <img src={qr} alt={`QR code that opens ${url}`} /> : <div className="qrcard-ph" />}
        <p className="qrcard-hint">Scan with your phone camera, or open</p>
        <p className="qrcard-url">{short}</p>
      </div>
    </div>
  );
}

// ---------- Name wall ----------

export function Wall({ people, fresh, picked = new Set(), onOpen }) {
  if (people.length === 0) {
    return <p className="wall-empty">Nobody yet. Scan the QR code to be the first name on the wall.</p>;
  }
  return (
    <>
      <div className={`wall ${people.length > 36 ? "dense" : ""}`}>
        {people.map((p) => {
          const cls = ["mini", p.demo && "demo", fresh.has(p.id) && "fresh", picked.has(p.name.toLowerCase()) && "picked"]
            .filter(Boolean)
            .join(" ");
          return (
            <button key={p.id} type="button" className={cls} onClick={() => onOpen(p)} title={`Show ${p.name}'s vector`}>
              <span className="mini-head">hello, my name is</span>
              <span className="mini-body">
                <span className="mini-name">{p.name}</span>
                <span className="mini-role">{p.role} · {p.city}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="wall-hint">Click a name tag to see the vector stored for that person.</p>
    </>
  );
}

// ---------- Vector panel ----------

// Colour for one number of the vector: yellow = positive, blue = negative, dark = near zero.
function cellColor(v, maxAbs) {
  const t = Math.min(Math.abs(v) / maxAbs, 1);
  const [r, g, b] = v >= 0 ? [255, 210, 63] : [91, 141, 239];
  const base = [30, 35, 80];
  const mix = (a, c) => Math.round(a + (c - a) * Math.sqrt(t));
  return `rgb(${mix(base[0], r)}, ${mix(base[1], g)}, ${mix(base[2], b)})`;
}

export function VectorPanel({ person, onClose }) {
  const ref = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    ref.current?.showModal();
    let stop = false;
    fetch(`/api/vector?id=${encodeURIComponent(person.id)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load the vector.");
        if (!stop) setData(json);
      })
      .catch((err) => !stop && setError(err.message));
    return () => { stop = true; };
  }, [person.id]);

  const v = data?.vector ?? [];
  const min = v.length ? Math.min(...v) : 0;
  const max = v.length ? Math.max(...v) : 0;

  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(v));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <dialog ref={ref} className="vpanel" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="vpanel-inner">
        <header className="vpanel-head">
          <div>
            <h2>{person.name}</h2>
            <p>{person.role} · {person.city}</p>
          </div>
          <button type="button" className="vpanel-close" onClick={() => ref.current.close()} aria-label="Close">✕</button>
        </header>

        {error && <p className="stage-error">{error}</p>}
        {!data && !error && <p className="thinking">Fetching the vector from the database…</p>}

        {data && (
          <>
            <section>
              <h3>The text that was embedded</h3>
              <pre className="vpanel-text">{data.text}</pre>
            </section>
            <section>
              <h3>
                The embedding the AI sees: {v.length} numbers
                <span className="vpanel-stats"> min {min.toFixed(4)} · max {max.toFixed(4)}</span>
              </h3>
              <VectorBars vector={v} />
              <p className="vpanel-legend">
                <span className="lg pos" /> positive <span className="lg neg" /> negative · each square is one number
              </p>
            </section>
            <section>
              <h3>
                All {v.length} numbers
                <button type="button" className="linkish" onClick={copy} style={{ marginLeft: 12 }}>
                  {copied ? "Copied" : "Copy as JSON"}
                </button>
              </h3>
              <ol className="vnums">
                {v.map((n, i) => (
                  <li key={i} className={n < 0 ? "neg" : ""}>{n.toFixed(5)}</li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
    </dialog>
  );
}

/** Shows **bold** from the LLM as bold text instead of raw asterisks. */
export function Rich({ text }) {
  const parts = String(text ?? "").split(/\*\*(.+?)\*\*/g);
  return parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));
}

// ---------- "What LangChain is doing": badges and code ----------

/** Small badge naming the LangChain call behind a step. */
export function LC({ children }) {
  return (
    <span className="lc">
      <span className="lc-tag">LangChain</span>
      <code>{children}</code>
    </span>
  );
}

const LC_CODE = {
  rag: [
    ["// 1. Embedding model turns the question into 768 numbers", "c"],
    ["const vector = await embeddings.embedQuery(question);", "", "GoogleGenerativeAIEmbeddings"],
    ["// 2. Vector store finds the closest profiles (the retriever step)", "c"],
    ["const matches = await vectorStore.similaritySearchVectorWithScore(vector, topK);", "", "PineconeStore"],
    ["// 3. Prompt template: system rules + matches + question", "c"],
    ['const prompt = ChatPromptTemplate.fromMessages([["system", rules + "{context}"], ["human", "{question}"]]);', "", "ChatPromptTemplate"],
    ["// 4. Chain = prompt piped into the LLM, then run it", "c"],
    ["const answer = await prompt.pipe(llm).invoke({ context: matches, question });", "", "ChatGoogleGenerativeAI"],
  ],
  plain: [
    ["// No retrieval: the question goes straight to the LLM", "c"],
    ['const prompt = ChatPromptTemplate.fromMessages([["system", "You are a helpful assistant."], ["human", "{question}"]]);', "", "ChatPromptTemplate"],
    ["const answer = await prompt.pipe(llm).invoke({ question });", "", "ChatGoogleGenerativeAI"],
  ],
  agent: [
    ["// 1. Tools: our own functions, described so the LLM knows when to use them", "c"],
    ['const countPeople = tool(countFn, { name: "count_people_by", description, schema: z.object({ field }) });', "", "tool()"],
    ["// 2. The agent: an LLM that can call tools in a loop", "c"],
    ["const agent = createAgent({ model: llm, tools: [searchPeople, countPeople, filterPeople], systemPrompt });", "", "createAgent()"],
    ["// 3. Run it: LLM picks a tool → app runs it → LLM reads the result → … → answer", "c"],
    ['const { messages } = await agent.invoke({ messages: [{ role: "user", content: question }] });', "", "AIMessage · ToolMessage"],
  ],
};

function LangChainInfo({ mode }) {
  const key = mode === "agent" ? "agent" : mode === "plain" ? "plain" : "rag";
  return (
    <details className="lcinfo" open>
      <summary>What LangChain is doing in this mode</summary>
      <pre className="lccode">
        {LC_CODE[key].map(([line, kind, cls], i) => (
          <div key={i} className={kind === "c" ? "lc-comment" : "lc-line"}>
            {line}
            {cls && <span className="lc-cls">{cls}</span>}
          </div>
        ))}
      </pre>
      {key === "rag" && mode === "both" && <p className="flow-note">Compare both runs this code and the RAG-off code side by side.</p>}
    </details>
  );
}

// ---------- A vector drawn as coloured squares ----------

export function VectorBars({ vector, label }) {
  const maxAbs = vector.length ? Math.max(...vector.map(Math.abs)) : 1;
  return (
    <div className="vbars" role="img" aria-label={label ?? `${vector.length} numbers shown as coloured cells`}>
      {vector.map((n, i) => (
        <i key={i} style={{ background: cellColor(n, maxAbs) }} title={`#${i + 1}: ${n}`} />
      ))}
    </div>
  );
}

// ---------- The full search process for one question, always open ----------

function SearchSteps({ rag, picked, topScore, showChunks, setShowChunks }) {
  const [allRanks, setAllRanks] = useState(false);
  const people = rag.ranking;
  const shown = allRanks ? people : people.slice(0, Math.max(rag.retrieved.length + 5, 12));
  const cut = rag.retrieved.length;

  return (
    <section className="scenes" aria-label="How the answer was found">
      <h2 className="scenes-title">How the answer was found</h2>
      <ol className="pipeline">
        <li>
          <div>
            <h3>Embedding: your question became {rag.dimensions} numbers</h3>
            <LC>GoogleGenerativeAIEmbeddings.embedQuery(question)</LC>
            <p>{rag.timings.embedMs} ms · same embedding model that was used for every profile</p>
            <VectorBars vector={rag.queryVector} label="The question's vector" />
            <p className="vector">[{rag.queryVectorPreview.join(", ")}, … {rag.dimensions - 6} more]</p>
          </div>
        </li>

        <li>
          <div>
            <h3>Search: everyone in the vector DB scored by cosine similarity</h3>
            <LC>PineconeStore.similaritySearchVectorWithScore(vector, k)</LC>
            <p>
              {people.length} records compared in {rag.timings.searchMs} ms. Higher score = closer meaning.
              The top {cut} cross the line and go to the LLM.
            </p>
            <ul className="hits">
              {shown.map((r, i) => (
                <li
                  key={i}
                  className={`hit ${r.inPrompt ? "in" : "out"} ${r.name && picked.has(r.name.toLowerCase()) ? "used" : ""} ${i === cut - 1 ? "cutline" : ""}`}
                >
                  <span className="hit-rank">{r.rank}</span>
                  <span className="hit-name">{r.name ?? "Event notes"}</span>
                  <span className="hit-bar"><i style={{ width: `${Math.max((r.score / topScore) * 100, 2)}%` }} /></span>
                  <span className="hit-score">{r.score.toFixed(3)}</span>
                  {r.inPrompt && showChunks && <span className="hit-text">{rag.retrieved[i]?.text}</span>}
                </li>
              ))}
            </ul>
            <p className="hits-actions">
              <button type="button" className="linkish" onClick={() => setShowChunks((v) => !v)}>
                {showChunks ? "Hide the profile text" : "Show the profile text of the top matches"}
              </button>
              {people.length > shown.length || allRanks ? (
                <button type="button" className="linkish" onClick={() => setAllRanks((v) => !v)}>
                  {allRanks ? "Show fewer" : `Show all ${people.length}`}
                </button>
              ) : null}
            </p>
          </div>
        </li>

        <li>
          <div>
            <h3>Augmentation: the top {cut} matches were pasted into the prompt</h3>
            <LC>ChatPromptTemplate.formatMessages({"{ context, question }"})</LC>
            <p>This is the exact text the LLM received: {rag.usage.input_tokens} input tokens.</p>
            <pre className="promptbox">{rag.prompt}</pre>
          </div>
        </li>

        <li>
          <div>
            <h3>Generation: the LLM wrote the answer from that prompt</h3>
            <LC>prompt.pipe(ChatGoogleGenerativeAI).invoke(…)</LC>
            <p>
              {rag.usage.output_tokens} output tokens in {rag.timings.llmMs} ms.
              {rag.mentioned.length > 0 && ` Names it used light up on the wall: ${rag.mentioned.join(", ")}.`}
            </p>
          </div>
        </li>
      </ol>
    </section>
  );
}

// ---------- Agent: answer + every tool call it made ----------

function AgentResult({ agent }) {
  const calls = agent.steps.filter((s) => s.kind === "call");
  const resultFor = (id) => agent.steps.find((s) => s.kind === "result" && s.id === id);
  return (
    <>
      <article className="answer agent">
        <h2>Agent: answer after calling {calls.length} {calls.length === 1 ? "tool" : "tools"}</h2>
        <p className="answer-text"><Rich text={agent.answer} /></p>
        <p className="answer-meta">
          {agent.usage.input_tokens} input + {agent.usage.output_tokens} output tokens across all LLM calls · {agent.timings.totalMs} ms
        </p>
      </article>
      <section className="scenes" aria-label="What the agent did">
        <h2 className="scenes-title">What the agent did</h2>
        {calls.length === 0 ? (
          <p className="flow-note">The LLM answered without calling any tool.</p>
        ) : (
          <ol className="pipeline">
            {calls.map((c) => {
              const r = resultFor(c.id);
              return (
                <li key={c.id}>
                  <div>
                    <h3>
                      The LLM asked our app to run <code className="toolname">{c.tool}</code>
                    </h3>
                    <LC>AIMessage.tool_calls → tool.invoke(args) → ToolMessage</LC>
                    <pre className="promptbox small">{JSON.stringify(c.args, null, 2)}</pre>
                    {r && (
                      <>
                        <p style={{ marginTop: 8 }}>The app ran it and sent back:</p>
                        <pre className="promptbox small">{prettyJson(r.result)}</pre>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
            <li>
              <div>
                <h3>The LLM read the tool results and wrote the answer</h3>
                <LC>createAgent(…).invoke() → final AIMessage</LC>
              </div>
            </li>
          </ol>
        )}
      </section>
    </>
  );
}

// Pretty-prints a tool result. Lists of people become one compact line per person.
function prettyJson(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return text.length > 1500 ? text.slice(0, 1500) + " …" : text;
  }
  const lines = JSON.stringify(
    data,
    (key, value) => (Array.isArray(value) && value.every((v) => typeof v !== "object") ? value.join(", ") : value),
    2
  )
    .replace(/\{\n\s+"name": ([^\n]+)\n\s+"city": ([^\n]+)\n\s+"role": ([^\n]+)\n\s+"skills": ([^\n]+)\n\s+\}/g, "{ name: $1 city: $2 role: $3 skills: $4 }")
    .split("\n");
  return lines.length > 40 ? [...lines.slice(0, 40), `  … ${lines.length - 40} more lines`].join("\n") : lines.join("\n");
}

// ---------- Q&A with the RAG switch ----------

export function AskPanel({ onPicked }) {
  const [question, setQuestion] = useState("");
  const [topK, setTopK] = useState(8);
  const [mode, setMode] = useState("rag"); // "rag" | "plain" | "both" | "agent"
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [showChunks, setShowChunks] = useState(false);
  const isAgent = mode === "agent";
  const ragOn = mode === "rag" || mode === "both";

  async function ask(q) {
    const text = (q ?? question).trim();
    if (!text || loading) return;
    setQuestion(text);
    setLoading(true);
    setError("");
    setResult(null);
    onPicked?.(new Set());
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, topK, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "The question failed. Try again.");
      setResult(data);
      onPicked?.(new Set(((data.rag ?? data.agent)?.mentioned ?? []).map((n) => n.toLowerCase())));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const picked = new Set((result?.rag?.mentioned ?? []).map((n) => n.toLowerCase()));
  const topScore = Math.max(...(result?.rag?.retrieved.map((r) => r.score) ?? [1]), 0.0001);

  return (
    <div className="askpanel">
      <div>
        <form className="ask" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about the people in this room"
            aria-label="Question"
            maxLength={300}
          />
          <button className="btn" disabled={loading}>{loading ? "Asking…" : "Ask"}</button>
        </form>

        <div className="controls">
          <div className="ragswitch" role="radiogroup" aria-label="RAG">
            {[
              ["rag", "RAG on"],
              ["plain", "RAG off"],
              ["both", "Compare both"],
              ["agent", "Agent + tools"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                className={`ragswitch-opt ${value} ${mode === value ? "on" : ""}`}
                onClick={() => setMode(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {ragOn && (
            <label>
              Top-K
              <input type="range" min={1} max={30} value={topK} onChange={(e) => setTopK(Number(e.target.value))} />
              <output>{topK}</output>
            </label>
          )}
        </div>

        {isAgent ? (
          <ol className="flow" aria-label="How the agent works">
            <li>Question</li>
            <li className="r">LLM picks a tool</li>
            <li className="r">App runs the tool</li>
            <li className="r">LLM reads the result, repeats if needed</li>
            <li>Answer</li>
          </ol>
        ) : (
          <ol className={`flow ${ragOn ? "" : "off"}`} aria-label="How the answer is made">
            <li>Question</li>
            {ragOn && (
              <>
                <li className="r">Embedding</li>
                <li className="r">Vector DB search</li>
                <li className="r">Top {topK} matches added to the prompt</li>
              </>
            )}
            <li>LLM</li>
            <li>Answer</li>
          </ol>
        )}
        {mode === "plain" && <p className="flow-note">RAG is off. The LLM never sees who is in this room, so it can only guess.</p>}
        {isAgent && (
          <div className="toolbox">
            <h3 className="toolbox-title">The agent's tools: it decides which ones to call</h3>
            <ul className="toolcards">
              <li>
                <code>search_people</code>
                <span>Finds people by <b>meaning</b>, using vector search</span>
              </li>
              <li>
                <code>count_people_by</code>
                <span>Counts <b>the whole room</b> by city, role, skill or hobby</span>
              </li>
              <li>
                <code>filter_people</code>
                <span>Lists <b>everyone</b> with an exact city, skill or role</span>
              </li>
            </ul>
          </div>
        )}
      </div>

      <div className="ask-grid">
        <div className="ask-main">
      {!result && !loading && !error && (
        <div className="ask-empty">
          <p className="ask-empty-big">Type a question above, or pick one from the sample list.</p>
          <p>
            {isAgent
              ? "The agent will choose its own tools, and every tool call will show up here."
              : mode === "plain"
                ? "RAG is off: the LLM answers alone, without the room's data."
                : "The answer shows up here, followed by every step of the search."}
          </p>
        </div>
      )}
      {(result || loading) && <p className="asked">“{question}”</p>}
      {error && <p className="stage-error" role="alert">{error}</p>}
      {loading && (
        <p className="thinking" role="status">
          <span className="dots" aria-hidden="true"><i /><i /><i /></span>
          {isAgent ? "The agent is picking tools…" : ragOn ? "Searching the room…" : "Asking the LLM…"}
        </p>
      )}

      {result?.agent && <AgentResult agent={result.agent} />}

      {result && !result.agent && (
        <>
          <div className={`answers ${result.plain && result.rag ? "two" : ""}`}>
            {result.rag && (
              <article className="answer">
                <h2>RAG on: answer using this room's data</h2>
                <p className="answer-text"><Rich text={result.rag.answer} /></p>
                <p className="answer-meta">
                  {result.rag.usage.input_tokens} input + {result.rag.usage.output_tokens} output tokens ·{" "}
                  {result.rag.timings.embedMs + result.rag.timings.searchMs + result.rag.timings.llmMs} ms
                </p>
              </article>
            )}
            {result.plain && (
              <article className="answer plain">
                <h2>RAG off: the LLM alone, no room data</h2>
                <p className="answer-text"><Rich text={result.plain.answer} /></p>
                <LC>prompt.pipe(ChatGoogleGenerativeAI).invoke({"{ question }"})</LC>
                <p className="answer-meta">
                  {result.plain.usage.input_tokens} input + {result.plain.usage.output_tokens} output tokens · {result.plain.timings.llmMs} ms
                </p>
              </article>
            )}
          </div>

          {result.rag && <SearchSteps rag={result.rag} picked={picked} topScore={topScore} showChunks={showChunks} setShowChunks={setShowChunks} />}
        </>
      )}
        </div>

        <div className="ask-side-col">
          <SampleList isAgent={isAgent} loading={loading} onPick={ask} />
          <LangChainInfo mode={mode} />
        </div>
      </div>
    </div>
  );
}

const AGENT_SAMPLES = [
  { lang: "EN", q: "Which city has the most people?" },
  { lang: "EN", q: "How many iOS developers are here?" },
  { lang: "EN", q: "What are the 3 most common skills in this room?" },
  { lang: "EN", q: "List everyone from Mohali who knows React" },
  { lang: "EN", q: "How many project managers and designers are here?" },
  { lang: "हिं", q: "सबसे ज़्यादा लोग किस शहर से हैं?" },
  { lang: "ਪੰ", q: "ਇਸ ਕਮਰੇ ਵਿੱਚ ਕਿੰਨੇ ਲੋਕ ਹਨ?" },
];

// The question list on the right, filtered by language.
function SampleList({ isAgent, loading, onPick }) {
  const [lang, setLang] = useState("EN");
  const list = isAgent ? AGENT_SAMPLES : SAMPLES;
  const langs = [...new Set(list.map((s) => s.lang))];
  const shown = list.filter((s) => s.lang === lang);
  return (
    <aside className="ask-side" aria-label="Sample questions">
      <h2>{isAgent ? "Questions for the agent" : "Try a question"}</h2>
      <div className="langtabs" role="tablist">
        {langs.map((l) => (
          <button key={l} type="button" role="tab" aria-selected={lang === l} className={lang === l ? "on" : ""} onClick={() => setLang(l)}>
            {{ EN: "English", "हिं": "हिंदी", "ਪੰ": "ਪੰਜਾਬੀ" }[l] ?? l}
          </button>
        ))}
      </div>
      <ul className="samplelist">
        {(shown.length ? shown : list).map((s) => (
          <li key={s.q}>
            <button type="button" onClick={() => onPick(s.q)} disabled={loading}>{s.q}</button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

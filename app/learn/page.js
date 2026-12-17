"use client";
// Projector screen 3: how Room GPT works, with a live similarity playground.
import { useEffect, useState } from "react";
import { TopNav } from "../components/nav.js";
import { VectorBars } from "../components/room.js";

const START = ["React developer from Pune", "Frontend engineer who builds websites", "I love playing cricket on weekends"];
const COLORS = ["#ffd23f", "#7fd8be", "#f59ab0", "#a7b8ff"];

const STEPS = [
  {
    title: "Collect",
    text: "You fill the form on your phone. Your answers become one LangChain Document: a short piece of text plus metadata like name and city.",
    code: "lib/profile.js",
  },
  {
    title: "Embed",
    text: "The embedding model gemini-embedding-001 turns that text into 768 numbers. Texts with similar meaning get similar numbers.",
    code: "lib/ai.js",
  },
  {
    title: "Store",
    text: "The vector and the text are saved (upserted) in Pinecone, a vector database, inside the namespace for this room.",
    code: "lib/store.js",
  },
  {
    title: "Ask",
    text: "A question is turned into 768 numbers with the same embedding model, so it can be compared with every profile.",
    code: "lib/rag.js",
  },
  {
    title: "Retrieve",
    text: "The vector DB scores every profile by cosine similarity and returns the Top-K closest. This part is the retriever.",
    code: "lib/store.js → search()",
  },
  {
    title: "Augment",
    text: "Those Top-K profiles are pasted into the prompt, after a system prompt that says: answer only from this context.",
    code: "lib/rag.js",
  },
  {
    title: "Generate",
    text: "The LLM (Gemini) reads the prompt and writes the answer. If the context has no answer, it says so instead of inventing one.",
    code: "lib/rag.js",
  },
];

function Playground() {
  const [texts, setTexts] = useState(START);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function compare(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/embed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Comparing failed. Try again.");
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const sorted = result ? [...result.pairs].sort((a, b) => b.score - a.score) : [];
  const best = sorted[0]?.score ?? 1;

  return (
    <section className="playground">
      <h2>Try it: does the AI think these mean the same thing?</h2>
      <p className="learn-lead">
        Write up to four sentences. Each one becomes an embedding, and the scores show how close their meanings are.
        Try different words with the same meaning, or a Hindi and an English sentence.
      </p>
      <form onSubmit={compare} className="pg-form">
        {texts.map((t, i) => (
          <label key={i} className="pg-row">
            <span className="pg-dot" style={{ background: COLORS[i] }} aria-hidden="true" />
            <input
              value={t}
              maxLength={200}
              onChange={(e) => setTexts((all) => all.map((x, j) => (j === i ? e.target.value : x)))}
              aria-label={`Sentence ${i + 1}`}
              placeholder="Write a sentence"
            />
            {texts.length > 2 && (
              <button type="button" className="pg-remove" aria-label={`Remove sentence ${i + 1}`} onClick={() => setTexts((all) => all.filter((_, j) => j !== i))}>
                ✕
              </button>
            )}
          </label>
        ))}
        <div className="pg-actions">
          {texts.length < 4 && (
            <button type="button" className="pg-add" onClick={() => setTexts((all) => [...all, ""])}>Add a sentence</button>
          )}
          <button className="btn pg-go" disabled={loading}>{loading ? "Comparing…" : "Compare meanings"}</button>
        </div>
      </form>

      {error && <p className="stage-error" role="alert">{error}</p>}

      {result && (
        <div className="pg-result">
          <div>
            <h3>Similarity scores (cosine)</h3>
            <ul className="pg-pairs">
              {sorted.map((p) => (
                <li key={`${p.a}-${p.b}`}>
                  <span className="pg-pair">
                    <span className="pg-dot" style={{ background: COLORS[p.a] }} />
                    <span className="pg-dot" style={{ background: COLORS[p.b] }} />
                    {result.texts[p.a]} <em>vs</em> {result.texts[p.b]}
                  </span>
                  <span className="hit-bar"><i style={{ width: `${(p.score / best) * 100}%` }} /></span>
                  <b>{p.score.toFixed(3)}</b>
                </li>
              ))}
            </ul>
            <p className="learn-note">Closer to 1 = closer meaning. {result.vectors[0].length} numbers per sentence, embedded in {result.ms} ms.</p>
          </div>
          <div>
            <h3>The vectors</h3>
            {result.vectors.map((v, i) => (
              <div key={i} className="pg-vec">
                <p><span className="pg-dot" style={{ background: COLORS[i] }} /> {result.texts[i]}</p>
                <VectorBars vector={v} label={`Vector for: ${result.texts[i]}`} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const HANDBOOK = `Leave policy
Every employee gets 18 paid leaves per year. Unused leaves can be carried forward up to a maximum of 6 days. Leave requests must be applied at least 3 days in advance through the HR portal.

Work timings
Office hours are 9:30 AM to 6:30 PM, Monday to Friday. Employees can work from home on two days each week after their manager approves it.

Salary policy
Salaries are credited on the last working day of every month. Salary slips are available on the HR portal from the first day of the next month.

Holiday policy
The company follows 12 public holidays every year, including Diwali, Holi, Eid and Christmas. The holiday calendar is shared every January.`;

const CHUNK_COLORS = ["#ffd23f", "#7fd8be", "#f59ab0", "#a7b8ff", "#ffb26b", "#c4e86b"];

function ChunkingLab() {
  const [text, setText] = useState(HANDBOOK);
  // Small enough that paragraphs get cut mid-way, so the overlap is visible straight away.
  const [size, setSize] = useState(100);
  const [overlap, setOverlap] = useState(30);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  // Re-split shortly after any change, so dragging a slider updates the chunks live.
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/chunk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, chunkSize: size, chunkOverlap: overlap }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Splitting failed.");
        setResult(data);
        setError("");
      } catch (err) {
        setError(err.message);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [text, size, overlap]);

  return (
    <section className="chunklab">
      <h2>Chunking: how a long document is cut before it's embedded</h2>
      <p className="learn-lead">
        A 100-page handbook is too big to embed as one piece, so it's cut into chunks. Drag the sliders: chunk size is the
        most characters in one chunk, and overlap repeats the end of one chunk at the start of the next so a sentence
        isn't lost at the cut. This runs LangChain's <code>RecursiveCharacterTextSplitter</code>, which prefers to cut at
        paragraphs, then lines, then words.
      </p>
      <div className="chunklab-grid">
        <div>
          <textarea className="chunklab-text" value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to split" maxLength={6000} />
          <div className="chunklab-sliders">
            <label>
              Chunk size <output>{size}</output>
              <input type="range" min={60} max={600} step={10} value={size} onChange={(e) => {
                const v = Number(e.target.value);
                setSize(v);
                if (overlap > v / 2) setOverlap(Math.floor(v / 2));
              }} />
            </label>
            <label>
              Overlap <output>{overlap}</output>
              <input type="range" min={0} max={Math.floor(size / 2)} step={5} value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} />
            </label>
          </div>
        </div>
        <div>
          {error && <p className="stage-error">{error}</p>}
          {result && (
            <>
              <p className="chunklab-count"><b>{result.chunks.length}</b> chunks · each one would become its own embedding</p>
              <ol className="chunklist">
                {result.chunks.map((c, i) => (
                  <li key={i} style={{ "--c": CHUNK_COLORS[i % CHUNK_COLORS.length] }}>
                    <span className="chunk-label">Chunk {i + 1} · {c.text.length} chars</span>
                    <p>
                      {c.overlapWithPrevious > 0 && <mark title="Repeated from the previous chunk">{c.text.slice(0, c.overlapWithPrevious)}</mark>}
                      {c.text.slice(c.overlapWithPrevious)}
                    </p>
                  </li>
                ))}
              </ol>
              <p className="learn-note"><mark>Highlighted text</mark> is the overlap repeated from the chunk before.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default function LearnPage() {
  return (
    <main className="screen">
      <TopNav />
      <div className="learn">
        <section>
          <h1 className="learn-title">How Room GPT works</h1>
          <p className="learn-lead">
            An LLM like ChatGPT or Gemini was trained months ago. It has never seen this room, so on its own it can only
            guess who is here. RAG (Retrieval-Augmented Generation) fixes that: we find the right data first and hand it to
            the LLM with the question.
          </p>
          <ol className="steps">
            {STEPS.map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <code>{s.code}</code>
              </li>
            ))}
          </ol>
          <div className="learn-split">
            <div>
              <h3>Built with LangChain.js</h3>
              <p>
                <code>ChatGoogleGenerativeAI</code> and <code>GoogleGenerativeAIEmbeddings</code> for the models,{" "}
                <code>Document</code> for each profile, <code>PineconeStore</code> for the vector DB,{" "}
                <code>RecursiveCharacterTextSplitter</code> for chunking long text, and{" "}
                <code>ChatPromptTemplate</code> piped into the model as a chain.
              </p>
            </div>
            <div>
              <h3>RAG on vs RAG off</h3>
              <p>
                On the Q&amp;A screen, switch RAG off and ask the same question. The same LLM, without the retrieved
                profiles, can't name anyone. The model didn't get smarter with RAG on; it got the right data.
              </p>
            </div>
          </div>
        </section>
        <Playground />
      </div>
      <ChunkingLab />
    </main>
  );
}

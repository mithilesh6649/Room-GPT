// POST { texts: ["...", "..."] } -> embeddings + cosine similarity between every pair.
// Used by the similarity playground on /learn.
import { getEmbeddings } from "../../../lib/ai.js";

export const runtime = "nodejs";

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request body must be JSON." }, { status: 400 });
  }
  const texts = (Array.isArray(body?.texts) ? body.texts : [])
    .map((t) => String(t ?? "").trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 4);
  if (texts.length < 2) return Response.json({ error: "Write at least two sentences to compare." }, { status: 400 });

  try {
    const t = Date.now();
    const vectors = await getEmbeddings().embedDocuments(texts);
    const ms = Date.now() - t;
    const pairs = [];
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        pairs.push({ a: i, b: j, score: Math.round(cosine(vectors[i], vectors[j]) * 1000) / 1000 });
      }
    }
    return Response.json({
      texts,
      vectors: vectors.map((v) => v.map((n) => Math.round(n * 100000) / 100000)),
      pairs,
      ms,
    });
  } catch (err) {
    console.error("embed failed", err);
    return Response.json({ error: "The embedding call failed. Try again." }, { status: 502 });
  }
}

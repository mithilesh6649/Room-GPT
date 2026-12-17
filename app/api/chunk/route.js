// POST { text, chunkSize, chunkOverlap } -> the chunks LangChain's splitter makes.
// Used by the chunking visualizer on /learn. No AI call: splitting is plain text work.
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

export const runtime = "nodejs";

// How much of the end of `a` is repeated at the start of `b` (the overlap).
function overlapLength(a, b) {
  for (let n = Math.min(a.length, b.length); n > 0; n--) {
    if (a.endsWith(b.slice(0, n))) return n;
  }
  return 0;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request body must be JSON." }, { status: 400 });
  }
  const text = String(body?.text ?? "").slice(0, 6000);
  const chunkSize = Math.min(Math.max(Number(body?.chunkSize) || 200, 40), 1000);
  const chunkOverlap = Math.min(Math.max(Number(body?.chunkOverlap) || 0, 0), Math.floor(chunkSize / 2));
  if (!text.trim()) return Response.json({ error: "Paste some text to split." }, { status: 400 });

  const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
  const chunks = await splitter.splitText(text);
  return Response.json({
    chunkSize,
    chunkOverlap,
    chunks: chunks.map((c, i) => ({ text: c, overlapWithPrevious: i ? overlapLength(chunks[i - 1], c) : 0 })),
  });
}

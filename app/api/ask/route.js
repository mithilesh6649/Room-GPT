import { askRoom, askWithoutData } from "../../../lib/rag.js";
import { askAgent } from "../../../lib/agent.js";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request body must be JSON." }, { status: 400 });
  }

  const question = String(body?.question ?? "").trim().slice(0, 300);
  if (question.length < 3) return Response.json({ error: "Type a question first." }, { status: 400 });

  const topK = Math.min(Math.max(Number(body?.topK) || 8, 1), 30);
  const temperature = Math.min(Math.max(Number(body?.temperature ?? 0.2), 0), 1);

  // mode: "rag" = with room data, "plain" = RAG switched off, "both" = side by side,
  // "agent" = the LLM picks tools to call (search, count, filter) before answering
  const mode = ["rag", "plain", "both", "agent"].includes(body?.mode) ? body.mode : "rag";

  try {
    if (mode === "agent") {
      const agent = await askAgent(question, { temperature });
      return Response.json({ question, mode, agent });
    }
    const [rag, plain] = await Promise.all([
      mode !== "plain" ? askRoom(question, { topK, temperature }) : null,
      mode !== "rag" ? askWithoutData(question, { temperature }) : null,
    ]);
    return Response.json({ question, mode, rag, plain });
  } catch (err) {
    console.error("ask failed", err);
    const limited = err?.status === 429 || /quota|rate/i.test(String(err?.message));
    return Response.json(
      { error: limited ? "Gemini's rate limit was hit. Wait a minute and ask again." : "The AI call failed. Check the server log and try again." },
      { status: limited ? 429 : 502 }
    );
  }
}

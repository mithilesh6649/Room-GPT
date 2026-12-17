import { listPeople, usingPinecone } from "../../../lib/store.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const people = await listPeople();
    return Response.json({ people, store: usingPinecone() ? "pinecone" : "local file" });
  } catch (err) {
    console.error("people failed", err);
    return Response.json({ error: "Could not read the vector database." }, { status: 502 });
  }
}

// GET /api/vector?id=person-xxx -> the full embedding stored for one attendee.
import { getRecord } from "../../../lib/store.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^person-[a-z0-9-]{1,60}$/i.test(id)) {
    return Response.json({ error: "Unknown person id." }, { status: 400 });
  }
  try {
    const record = await getRecord(id);
    if (!record) return Response.json({ error: "This person is no longer in the room." }, { status: 404 });
    const { name, city, role } = record.metadata;
    return Response.json({ id, name, city, role, text: record.text, vector: record.vector });
  } catch (err) {
    console.error("vector failed", err);
    return Response.json({ error: "Could not read the vector database." }, { status: 502 });
  }
}

// GET /api/match?id=<device id> -> the 3 attendees whose profiles are closest to yours.
// Pure vector search: your stored embedding is the query. No LLM call.
import { getRecord, search, parseProfileText } from "../../../lib/store.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const deviceId = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[a-z0-9-]{8,40}$/i.test(deviceId)) {
    return Response.json({ error: "Missing device id." }, { status: 400 });
  }
  const id = `person-${deviceId}`;
  try {
    const me = await getRecord(id);
    if (!me) return Response.json({ error: "Join the room first." }, { status: 404 });

    const results = await search(me.vector, 12);
    const matches = results
      .filter(([doc]) => doc.metadata?.type === "person" && doc.metadata?.name !== me.metadata.name)
      .slice(0, 3)
      .map(([doc, score]) => {
        const p = parseProfileText(doc.pageContent);
        return {
          name: doc.metadata.name,
          role: doc.metadata.role,
          city: doc.metadata.city,
          skills: p.skills ?? "",
          score: Math.round(score * 1000) / 1000,
        };
      });
    return Response.json({ matches });
  } catch (err) {
    console.error("match failed", err);
    return Response.json({ error: "Could not search the room. Try again." }, { status: 502 });
  }
}

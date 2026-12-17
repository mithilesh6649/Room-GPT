// An attendee submits the form -> profile becomes a Document -> embedding -> vector DB.
import { cleanProfile, validateProfile, profileToDocument } from "../../../lib/profile.js";
import { getEmbeddings } from "../../../lib/ai.js";
import { upsert } from "../../../lib/store.js";

export const runtime = "nodejs";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The request body must be JSON." }, { status: 400 });
  }

  // The phone keeps the same id, so submitting again updates the profile instead of adding a copy.
  const id = String(body?.id ?? "");
  if (!/^[a-z0-9-]{8,40}$/i.test(id)) {
    return Response.json({ error: "Missing device id. Reload the page and try again." }, { status: 400 });
  }

  const profile = cleanProfile(body?.profile);
  const problem = validateProfile(profile);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  try {
    const doc = profileToDocument(profile);
    const vector = await getEmbeddings().embedQuery(doc.pageContent);
    await upsert([doc], [vector], [`person-${id}`]);
    return Response.json({ ok: true, name: profile.name });
  } catch (err) {
    console.error("join failed", err);
    return Response.json({ error: "Saving your profile failed. Try again in a few seconds." }, { status: 502 });
  }
}

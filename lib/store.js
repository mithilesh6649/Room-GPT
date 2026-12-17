// The vector database.
// With PINECONE_API_KEY set, vectors live in Pinecone (needed on Vercel, where
// the server forgets everything between requests). Without it, they are saved
// to a JSON file on this computer, which is enough to try the app locally.
import fs from "node:fs/promises";
import path from "node:path";
import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { Document } from "@langchain/core/documents";
import { getEmbeddings } from "./ai.js";

export const NAMESPACE = process.env.ROOM_NAMESPACE || "room";
export const INDEX_NAME = process.env.PINECONE_INDEX || "room-gpt";
export const usingPinecone = () => Boolean(process.env.PINECONE_API_KEY);

// ---------- Pinecone ----------
let pineconeClient;
function pinecone() {
  pineconeClient ??= new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  return pineconeClient;
}
const pineconeNamespace = () => pinecone().index(INDEX_NAME).namespace(NAMESPACE);
const pineconeStore = () =>
  new PineconeStore(getEmbeddings(), { pineconeIndex: pinecone().index(INDEX_NAME), namespace: NAMESPACE });

// ---------- Local JSON file ----------
const LOCAL_FILE = process.env.VERCEL ? "/tmp/room-gpt.json" : path.join(process.cwd(), ".data", "room-gpt.json");

async function readLocal() {
  try {
    return JSON.parse(await fs.readFile(LOCAL_FILE, "utf8"));
  } catch {
    return [];
  }
}
async function writeLocal(rows) {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(rows));
}

// ---------- Public API used by the routes and scripts ----------

/** Upsert: insert new records, or replace records that have the same id. */
export async function upsert(documents, vectors, ids) {
  if (usingPinecone()) {
    await pineconeStore().addVectors(vectors, documents, { ids });
    return;
  }
  const rows = (await readLocal()).filter((r) => !ids.includes(r.id));
  documents.forEach((doc, i) =>
    rows.push({ id: ids[i], pageContent: doc.pageContent, metadata: doc.metadata, vector: vectors[i] })
  );
  await writeLocal(rows);
}

/** Similarity search: the top-K records closest to the question's vector. */
export async function search(queryVector, k) {
  if (usingPinecone()) {
    return pineconeStore().similaritySearchVectorWithScore(queryVector, k);
  }
  const rows = await readLocal();
  const memory = new MemoryVectorStore(getEmbeddings()); // cosine similarity
  await memory.addVectors(
    rows.map((r) => r.vector),
    rows.map((r) => new Document({ pageContent: r.pageContent, metadata: r.metadata }))
  );
  return memory.similaritySearchVectorWithScore(queryVector, k);
}

/** Everyone who joined, for the name wall on the stage screen. */
export async function listPeople() {
  let records = [];
  if (usingPinecone()) {
    const ns = pineconeNamespace();
    let token;
    do {
      const page = await ns.listPaginated({ prefix: "person-", limit: 100, paginationToken: token });
      const ids = (page.vectors ?? []).map((v) => v.id);
      if (ids.length) {
        const fetched = await ns.fetch(ids);
        records.push(...Object.values(fetched.records ?? {}).map((r) => ({ ...(r.metadata ?? {}), id: r.id })));
      }
      token = page.pagination?.next;
    } while (token);
  } else {
    records = (await readLocal()).map((r) => ({ ...r.metadata, id: r.id }));
  }
  return records
    .filter((m) => m.type === "person")
    .map(({ id, name, city, role, joinedAt, demo }) => ({ id, name, city, role, joinedAt, demo: Boolean(demo) }))
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

/** Turns a profile's text ("Name: …\nCity: …\nSkills: …") back into fields. */
export function parseProfileText(text) {
  const out = {};
  for (const line of String(text ?? "").split("\n")) {
    const m = line.match(/^(Name|City|Works as|Skills|Hobby|About):\s*(.*)$/);
    if (m) out[{ Name: "name", City: "city", "Works as": "role", Skills: "skills", Hobby: "hobby", About: "about" }[m[1]]] = m[2].trim();
  }
  return out;
}

/** Every attendee with all their fields (used by the agent's tools). */
export async function allProfiles() {
  let rows = [];
  if (usingPinecone()) {
    const ns = pineconeNamespace();
    let token;
    do {
      const page = await ns.listPaginated({ prefix: "person-", limit: 100, paginationToken: token });
      const ids = (page.vectors ?? []).map((v) => v.id);
      if (ids.length) {
        const fetched = await ns.fetch(ids);
        rows.push(...Object.values(fetched.records ?? {}).map((r) => ({ id: r.id, metadata: r.metadata ?? {}, text: r.metadata?.text })));
      }
      token = page.pagination?.next;
    } while (token);
  } else {
    rows = (await readLocal()).map((r) => ({ id: r.id, metadata: r.metadata, text: r.pageContent }));
  }
  return rows
    .filter((r) => r.metadata.type === "person")
    .map((r) => {
      const p = parseProfileText(r.text);
      return {
        id: r.id,
        name: r.metadata.name ?? p.name,
        city: r.metadata.city ?? p.city,
        role: r.metadata.role ?? p.role,
        skills: (p.skills ?? "").split(",").map((s) => s.trim()).filter(Boolean),
        hobby: p.hobby ?? "",
        about: p.about ?? "",
        demo: Boolean(r.metadata.demo),
      };
    });
}

/** One record with its full vector: what the vector DB actually stores. */
export async function getRecord(id) {
  if (usingPinecone()) {
    const fetched = await pineconeNamespace().fetch([id]);
    const r = fetched.records?.[id];
    if (!r) return null;
    const { text, ...metadata } = r.metadata ?? {};
    return { id, text: String(text ?? ""), metadata, vector: r.values ?? [] };
  }
  const r = (await readLocal()).find((row) => row.id === id);
  return r ? { id, text: r.pageContent, metadata: r.metadata, vector: r.vector } : null;
}

/** Deletes every record in the room's namespace. */
export async function deleteAll() {
  if (usingPinecone()) {
    try {
      await pineconeNamespace().deleteAll();
    } catch (err) {
      if (err?.name !== "PineconeNotFoundError") throw err; // namespace already empty
    }
    return;
  }
  await writeLocal([]);
}

/** Deletes only records whose metadata matches, e.g. { demo: true }. */
export async function deleteWhere(predicate) {
  if (usingPinecone()) {
    const ns = pineconeNamespace();
    let token;
    do {
      const page = await ns.listPaginated({ limit: 100, paginationToken: token });
      const ids = (page.vectors ?? []).map((v) => v.id);
      if (ids.length) {
        const fetched = await ns.fetch(ids);
        const doomed = Object.values(fetched.records ?? {})
          .filter((r) => predicate(r.metadata ?? {}))
          .map((r) => r.id);
        if (doomed.length) await ns.deleteMany(doomed);
      }
      token = page.pagination?.next;
    } while (token);
    return;
  }
  await writeLocal((await readLocal()).filter((r) => !predicate(r.metadata)));
}

/** Creates the Pinecone index if it does not exist yet (run once via `npm run setup`). */
export async function ensurePineconeIndex(dimension) {
  const { indexes = [] } = await pinecone().listIndexes();
  if (indexes.some((i) => i.name === INDEX_NAME)) return false;
  await pinecone().createIndex({
    name: INDEX_NAME,
    dimension,
    metric: "cosine",
    spec: { serverless: { cloud: "aws", region: "us-east-1" } },
    waitUntilReady: true,
  });
  return true;
}

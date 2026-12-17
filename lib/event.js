// Event notes (agenda, venue, wifi...) are a longer document, so they go
// through CHUNKING before embedding: one long text -> small overlapping chunks.
import fs from "node:fs/promises";
import path from "node:path";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Document } from "@langchain/core/documents";
import { getEmbeddings } from "./ai.js";
import { upsert, deleteWhere } from "./store.js";

export async function ingestEventNotes(file = path.join(process.cwd(), "data", "event.md")) {
  const text = await fs.readFile(file, "utf8");

  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 400, chunkOverlap: 60 });
  const chunks = await splitter.splitDocuments([
    new Document({ pageContent: text, metadata: { type: "event", source: "event.md" } }),
  ]);

  const vectors = await getEmbeddings().embedDocuments(chunks.map((c) => c.pageContent));

  await deleteWhere((m) => m.type === "event"); // replace the old notes
  const ids = chunks.map((_, i) => `event-${i}`);
  await upsert(
    chunks.map((c) => new Document({ pageContent: c.pageContent, metadata: { type: "event", source: "event.md" } })),
    vectors,
    ids
  );
  return chunks.map((c) => c.pageContent);
}

// npm run setup
// 1. Creates the Pinecone index (only when PINECONE_API_KEY is set)
// 2. Chunks + embeds data/event.md into the vector DB
import { EMBEDDING_DIMENSIONS, CHAT_MODEL } from "../lib/ai.js";
import { usingPinecone, ensurePineconeIndex, INDEX_NAME, NAMESPACE } from "../lib/store.js";
import { ingestEventNotes } from "../lib/event.js";

console.log(`Chat model: ${CHAT_MODEL}`);
console.log(`Vector DB:  ${usingPinecone() ? `Pinecone index "${INDEX_NAME}", namespace "${NAMESPACE}"` : "local file (.data/room-gpt.json)"}`);

if (usingPinecone()) {
  const created = await ensurePineconeIndex(EMBEDDING_DIMENSIONS);
  console.log(created ? `Created Pinecone index "${INDEX_NAME}" (${EMBEDDING_DIMENSIONS} dims, cosine).` : `Pinecone index "${INDEX_NAME}" already exists.`);
}

const chunks = await ingestEventNotes();
console.log(`\nevent.md was split into ${chunks.length} chunks and stored:`);
chunks.forEach((c, i) => console.log(`\n--- chunk ${i + 1} (${c.length} chars) ---\n${c}`));
console.log("\nSetup done.");

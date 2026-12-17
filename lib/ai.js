// The two AI models the app uses.
//   1. Chat model (LLM): reads the context and writes the answer.
//   2. Embedding model: turns text into a vector (a list of 768 numbers)
//      so that texts with similar meaning end up close together.
import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

export const CHAT_MODEL = process.env.CHAT_MODEL || "gemini-3.5-flash-lite";
export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;

function apiKey() {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("GOOGLE_API_KEY is missing. Add it to .env.local (or to Vercel's environment variables).");
  return key;
}

// Temperature: low = focused and consistent, high = creative and varied.
export function getChatModel(temperature = 0.2) {
  return new ChatGoogleGenerativeAI({
    model: CHAT_MODEL,
    apiKey: apiKey(),
    temperature,
    maxRetries: 2,
  });
}

export function getEmbeddings() {
  return new GoogleGenerativeAIEmbeddings({
    model: EMBEDDING_MODEL,
    apiKey: apiKey(),
    outputDimensionality: EMBEDDING_DIMENSIONS,
  });
}

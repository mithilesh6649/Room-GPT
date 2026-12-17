/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets phones on the same wifi use the dev server (npm run dev) via this PC's IP.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // Keep these server-only packages out of the bundler; Node loads them directly.
  serverExternalPackages: [
    "@pinecone-database/pinecone",
    "@langchain/core",
    "@langchain/classic",
    "@langchain/google-genai",
    "@langchain/pinecone",
    "@langchain/textsplitters",
    "langchain",
    "langsmith",
    "@langchain/langgraph",
  ],
};

export default nextConfig;

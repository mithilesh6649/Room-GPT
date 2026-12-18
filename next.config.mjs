/** @type {import('next').NextConfig} */
const nextConfig = {
  // Short link for the slides: /slides -> the PDF in /public
  async redirects() {
    return [
      { source: "/slides", destination: "/How-AI-Works.pdf", permanent: false },
      // The HTML deck loads images from "imgj/…" relative to itself, so it lives in /deck/
      { source: "/deck", destination: "/deck/index.html", permanent: false },
    ];
  },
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

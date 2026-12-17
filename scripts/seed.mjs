// npm run seed
// Adds made-up demo attendees so you can rehearse before real people join.
// Remove them with `npm run reset -- --demo` (real attendees stay).
import { getEmbeddings } from "../lib/ai.js";
import { upsert } from "../lib/store.js";
import { cleanProfile, profileToDocument } from "../lib/profile.js";

const DEMO_PEOPLE = [
  { name: "Aarav Mehta", city: "Pune", role: "Frontend developer", skills: "React, Next.js, Tailwind CSS", hobby: "Cricket", about: "Wants to add an AI chatbot to his company's website." },
  { name: "Priya Nair", city: "Kochi", role: "Data analyst", skills: "Python, SQL, Power BI", hobby: "Carnatic music" },
  { name: "Rohan Gupta", city: "Delhi", role: "Backend developer", skills: "Node.js, Express, MongoDB, Redis", hobby: "Trekking in the Himalayas" },
  { name: "Sneha Patil", city: "Pune", role: "UI/UX designer", skills: "Figma, design systems, user research", hobby: "Sketching" },
  { name: "Imran Shaikh", city: "Mumbai", role: "Final-year B.Tech student", skills: "Java, DSA, a little machine learning", hobby: "Football", about: "Looking for an internship in AI." },
  { name: "Kavya Reddy", city: "Hyderabad", role: "ML engineer", skills: "PyTorch, LLM fine-tuning, Hugging Face", hobby: "Reading sci-fi" },
  { name: "Arjun Singh", city: "Jaipur", role: "Startup founder", skills: "Product management, sales, no-code tools", hobby: "Photography", about: "Building an AI tool for small shop owners." },
  { name: "Meera Iyer", city: "Chennai", role: "QA engineer", skills: "Playwright, Selenium, API testing", hobby: "Bharatanatyam" },
  { name: "Vikram Joshi", city: "Ahmedabad", role: "DevOps engineer", skills: "AWS, Docker, Kubernetes, CI/CD", hobby: "Chess" },
  { name: "Ananya Das", city: "Kolkata", role: "Content writer", skills: "Copywriting, SEO, prompt engineering", hobby: "Poetry" },
  { name: "Karan Malhotra", city: "Bengaluru", role: "Full-stack developer", skills: "React, Node.js, PostgreSQL, LangChain", hobby: "Cycling" },
  { name: "Fatima Khan", city: "Lucknow", role: "BCA student", skills: "HTML, CSS, JavaScript", hobby: "Cooking", about: "Just started learning web development." },
];

const docs = DEMO_PEOPLE.map((p) => profileToDocument(cleanProfile(p), { demo: true }));
const vectors = await getEmbeddings().embedDocuments(docs.map((d) => d.pageContent));
await upsert(docs, vectors, DEMO_PEOPLE.map((_, i) => `person-demo-${i + 1}`));

console.log(`Added ${docs.length} demo attendees (${vectors[0].length}-dimension embeddings).`);
console.log("Remove them later with: npm run reset -- --demo");

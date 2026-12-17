// Turns what an attendee typed into a LangChain Document.
// pageContent = the text that gets embedded and searched.
// metadata    = extra fields stored next to the vector (shown on the name wall).
import { Document } from "@langchain/core/documents";

export const LIMITS = { name: 40, city: 40, role: 60, skills: 160, hobby: 100, about: 240 };

function clean(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function cleanProfile(input) {
  const p = {};
  for (const [field, max] of Object.entries(LIMITS)) p[field] = clean(input?.[field], max);
  return p;
}

export function validateProfile(p) {
  if (p.name.length < 2) return "Write your name (at least 2 letters).";
  if (!p.city) return "Write the city you are from.";
  if (!p.role) return "Write what you do, for example iOS developer or project manager.";
  if (!p.skills) return "Write at least one skill.";
  return null;
}

export function profileToDocument(p, { demo = false } = {}) {
  const lines = [
    `Name: ${p.name}`,
    `City: ${p.city}`,
    `Works as: ${p.role}`,
    `Skills: ${p.skills}`,
    p.hobby && `Hobby: ${p.hobby}`,
    p.about && `About: ${p.about}`,
  ].filter(Boolean);

  return new Document({
    pageContent: lines.join("\n"),
    metadata: {
      type: "person",
      name: p.name,
      city: p.city,
      role: p.role,
      joinedAt: Date.now(),
      demo,
    },
  });
}

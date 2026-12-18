"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/stage", "Join screen"],
  ["/ask", "Q&A"],
  ["/learn", "How it works"],
];

export function TopNav({ count }) {
  const path = usePathname();
  return (
    <header className="topnav">
      <div className="topnav-brand">
        <span className="brand">Room GPT</span>
        {typeof count === "number" && (
          <span className="topnav-count">{count} {count === 1 ? "person" : "people"} in the room</span>
        )}
      </div>
      <nav aria-label="Screens">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined}>
            {label}
          </Link>
        ))}
        <a href="/How-AI-Works.pdf" download="How-AI-Works.pdf">Slides (PDF)</a>
        <a href="/deck/index.html" target="_blank" rel="noopener">Deck (web)</a>
      </nav>
    </header>
  );
}

"use client";
// Projector screen 1: show this while people join. Big QR code + live name wall.
import { useState } from "react";
import { TopNav } from "../components/nav.js";
import { QRCard, Wall, VectorPanel, useJoinUrl, usePeople } from "../components/room.js";

export default function StagePage() {
  const join = useJoinUrl();
  const { people, store, fresh } = usePeople();
  const [open, setOpen] = useState(null);
  const realCount = people.filter((p) => !p.demo).length;

  return (
    <main className="screen">
      <TopNav />
      <div className="joinscreen">
        <div className="joinscreen-left">
          <h1 className="joinscreen-title">An AI that only knows the people in this room</h1>
          <QRCard {...join} />
        </div>

        <section className="joinscreen-right">
          <div className="count" aria-live="polite">
            <b>{realCount}</b>
            <span>{realCount === 1 ? "person has joined" : "people have joined"}</span>
          </div>
          <p className="store-note">Each name tag is one record in the vector DB ({store || "…"}).</p>
          <Wall people={people} fresh={fresh} onOpen={setOpen} />
        </section>
      </div>
      {open && <VectorPanel person={open} onClose={() => setOpen(null)} />}
    </main>
  );
}

"use client";
// Projector screen 2: questions and answers, with the RAG on/off switch.
import { useState } from "react";
import { TopNav } from "../components/nav.js";
import { AskPanel, Wall, VectorPanel, usePeople } from "../components/room.js";

export default function AskPage() {
  const { people, fresh } = usePeople();
  const [picked, setPicked] = useState(new Set());
  const [open, setOpen] = useState(null);

  return (
    <main className="screen">
      <TopNav count={people.filter((p) => !p.demo).length} />
      <div className="askscreen">
        <AskPanel onPicked={setPicked} />
        <section>
          <h2 className="wall-title">Who's in the room</h2>
          <Wall people={people} fresh={fresh} picked={picked} onOpen={setOpen} />
        </section>
      </div>
      {open && <VectorPanel person={open} onClose={() => setOpen(null)} />}
    </main>
  );
}

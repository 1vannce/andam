"use client";

import { useId, useState } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { readCards } from "./cards";

// Saved flashcards, one at a time: read the front, then show the back. The text
// is shown as it is, never changed. It reads fine without motion, so there is none.
export function Flashcards({ text }: { text: string }) {
  const cards = readCards(text);
  const [at, setAt] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const id = useId();
  if (cards.length === 0) return null;

  const index = Math.min(at, cards.length - 1);
  const card = cards[index];
  const go = (to: number) => {
    setAt(to);
    setShowBack(false);
  };

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="study.cards" />
      </h2>
      <div className="dog-ear flex min-h-40 flex-col justify-center gap-2 rounded-xl border border-border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <Say k="study.count" args={[index + 1, cards.length]} />
        </p>
        <p className="text-xl font-semibold">{card.front}</p>
        {showBack && <p className="text-base">{card.back}</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setShowBack(!showBack)}>
          <Say k={showBack ? "study.hide" : "study.show"} />
        </Button>
        <Button variant="outline" onClick={() => go(index - 1)} disabled={index === 0}>
          <Say k="study.previous" />
        </Button>
        <Button
          variant="outline"
          onClick={() => go(index + 1)}
          disabled={index === cards.length - 1}
        >
          <Say k="study.next" />
        </Button>
      </div>
    </section>
  );
}

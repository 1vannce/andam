"use client";

import { useId, useState, type ReactNode } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";

// Saved flashcards, one at a time: read the front, then show the back. Each side is
// drawn on the server by ./lines.tsx as the paper draws it, with every word kept. It reads
// fine without motion, so there is none.
// Next and Previous go round, so they never turn off under the keyboard's focus.
export type DrawnCard = { front: ReactNode; back: ReactNode };

export function Flashcards({ cards }: { cards: DrawnCard[] }) {
  const [at, setAt] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const id = useId();
  if (cards.length === 0) return null;

  const index = Math.min(at, cards.length - 1);
  const card = cards[index];
  const go = (step: number) => {
    setAt((index + step + cards.length) % cards.length);
    setShowBack(false);
  };

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="study.cards" />
      </h2>
      <div
        aria-live="polite"
        className="flex min-h-40 flex-col justify-center gap-2 rounded-xl border border-border bg-card p-6 text-center"
      >
        <p className="text-sm text-muted-foreground">
          <Say k="study.count" args={[index + 1, cards.length]} />
        </p>
        <p className="text-xl font-semibold">{card.front}</p>
        {showBack && (
          <p id={`${id}-back`} className="text-base">
            {card.back}
          </p>
        )}
      </div>
      {/* On a phone the flip button has its own row, above Previous and Next. */}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <Button
          className="max-sm:col-span-2"
          onClick={() => setShowBack(!showBack)}
          aria-expanded={showBack}
          aria-controls={showBack ? `${id}-back` : undefined}
        >
          <Say k={showBack ? "study.hide" : "study.show"} />
        </Button>
        {cards.length > 1 && (
          <>
            <Button variant="outline" className="max-sm:px-2" onClick={() => go(-1)}>
              <Say k="study.previous" />
            </Button>
            <Button variant="outline" className="max-sm:px-2" onClick={() => go(1)}>
              <Say k="study.next" />
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

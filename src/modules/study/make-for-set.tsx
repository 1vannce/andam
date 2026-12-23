"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Say } from "@/components/say";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import type { AiShare } from "@/db/ai-turns";
import { cn } from "@/lib/utils";
import { MAX_SOURCE } from "./make";
import { MakeFromWork } from "./make-from-work";

// Makes flashcards or a quiz from the ticked notes of a study set, and puts them in the set.
// When they are too long together, the user's own AI chat can do it.
export function MakeForSet({
  setId,
  userId,
  today,
  works,
  chat,
}: {
  setId: string;
  userId: string;
  today: AiShare | null;
  works: { id: string; title: string; length: number }[];
  // The pages of the two formats with this set's notes and files ticked.
  chat: { flashcards?: string; quiz?: string };
}) {
  const [off, setOff] = useState<string[]>([]);
  const ticked = works.filter(({ id }) => !off.includes(id));
  const length = ticked.reduce((sum, work) => sum + work.length, 0);
  const id = useId();
  return (
    <MakeFromWork
      workIds={ticked.map(({ id }) => id)}
      length={length}
      setId={setId}
      userId={userId}
      today={today}
    >
      {works.length > 1 && (
        <fieldset className="min-w-0">
          <legend className="font-semibold">
            <Say k="sets.makeFrom" />
          </legend>
          {works.map((work) => (
            <label key={work.id} className="flex min-h-12 items-center gap-3 wrap-anywhere">
              <input
                type="checkbox"
                checked={!off.includes(work.id)}
                onChange={() =>
                  setOff(off.includes(work.id) ? off.filter((one) => one !== work.id) : [...off, work.id])
                }
                className="size-5 shrink-0 accent-primary"
              />
              {work.title}
            </label>
          ))}
          <p id={`${id}-length`} className="text-sm text-muted-foreground">
            <Say k="sets.length" args={[length, MAX_SOURCE]} />
          </p>
        </fieldset>
      )}
      {length > MAX_SOURCE && (
        <div className="space-y-2">
          <p>
            <Say k="sets.tooLong" />
          </p>
          <div className="flex flex-wrap gap-3">
            {(["flashcards", "quiz"] as const).map((kind) => {
              const href = chat[kind];
              return (
                href && (
                  <Link
                    key={kind}
                    href={href}
                    className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
                  >
                    <Say k={kind === "quiz" ? "sets.quizInChat" : "sets.cardsInChat"} />
                  </Link>
                )
              );
            })}
          </div>
        </div>
      )}
    </MakeFromWork>
  );
}

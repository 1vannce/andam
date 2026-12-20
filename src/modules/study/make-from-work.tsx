"use client";

import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState, useTransition } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { makeFromWork } from "./actions";
import { MAX_SOURCE, type MakeKind } from "./make";

// Buttons on saved notes or a reviewer that make flashcards or a quiz from its text,
// saved as a new work that opens next. Only the text goes to the AI.
export function MakeFromWork({
  workId,
  text,
  aiOn,
}: {
  workId: string;
  text: string;
  aiOn: boolean;
}) {
  const [making, setMaking] = useState<MakeKind>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setError(undefined), []);
  if (!aiOn) return null;
  const tooLong = text.trim().length > MAX_SOURCE;

  const make = (kind: MakeKind) => {
    setError(undefined);
    setMaking(kind);
    startTransition(async () => {
      try {
        const result = await makeFromWork({ workId, kind });
        if (result.id) {
          router.push(`/items/${result.id}`);
          return;
        }
        setError(result.error);
      } catch {
        setError(
          "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
        );
      }
      setMaking(undefined);
    });
  };

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="make.title" />
      </h2>
      <p className="text-muted-foreground">
        <Say k={tooLong ? "make.tooLong" : "make.note"} />
      </p>
      {!tooLong && (
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" disabled={pending} onClick={() => make("flashcards")}>
            <Say k={pending && making === "flashcards" ? "make.making" : "make.flashcards"} />
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => make("quiz")}>
            <Say k={pending && making === "quiz" ? "make.making" : "make.quiz"} />
          </Button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

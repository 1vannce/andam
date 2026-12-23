"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { today } from "@/lib/day";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { useSlowCall } from "@/lib/use-slow-call";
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
  // A new work whose answer stopped before the end, to check before using it.
  const [cutId, setCutId] = useState<string>();
  // A new work that was ready only after the user left the page.
  const [readyId, setReadyId] = useState<string>();
  // The new work is on its way, so a second tap must not make another.
  const [opening, setOpening] = useState(false);
  const { pending, call } = useSlowCall();
  const router = useRouter();
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setCutId(undefined);
      setReadyId(undefined);
      setOpening(false);
    },
    [],
  );
  if (!aiOn) return null;
  const tooLong = text.trim().length > MAX_SOURCE;
  const busy = pending || opening;

  const make = (kind: MakeKind) => {
    setError(undefined);
    setCutId(undefined);
    setReadyId(undefined);
    setMaking(kind);
    call(async (left) => {
      try {
        const result = await makeFromWork({ workId, kind, savedOn: today() });
        // After leaving the page, opening the new work would pull the user away from
        // where they are now. A link to it waits here for when they come back.
        if (left()) {
          if (result.id) (result.cut ? setCutId : setReadyId)(result.id);
          return;
        }
        if (result.id && result.cut) {
          setCutId(result.id);
        } else if (result.id) {
          setOpening(true);
          router.push(`/items/${result.id}`);
          return;
        }
        setError(result.error);
      } catch {
        if (!left()) {
          setError(
            "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
          );
        }
      }
    });
  };

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <details>
        <summary className="min-h-12 cursor-pointer rounded-lg py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring">
          <h2 id={`${id}-title`} className="inline text-xl font-semibold">
            <Say k="make.title" />
          </h2>
        </summary>
        <div className="space-y-3">
          <p className="text-muted-foreground">
            <Say k={tooLong ? "make.tooLong" : "make.note"} />
          </p>
          {!tooLong && (
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" disabled={busy} onClick={() => make("flashcards")}>
                <Say k={busy && making === "flashcards" ? "make.making" : "make.flashcards"} />
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => make("quiz")}>
                <Say k={busy && making === "quiz" ? "make.making" : "make.quiz"} />
              </Button>
            </div>
          )}
        </div>
      </details>
      <ErrorText>{error}</ErrorText>
      <p role="status" className="empty:hidden">
        {(cutId ?? readyId) && (
          <>
            <Say k={cutId ? "make.cut" : "make.ready"} />{" "}
            <Link href={`/items/${cutId ?? readyId}`} className="font-semibold underline underline-offset-4">
              <Say k="make.openCut" />
            </Link>
          </>
        )}
      </p>
    </section>
  );
}

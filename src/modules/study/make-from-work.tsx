"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { today } from "@/lib/day";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import type { AiShare } from "@/db/ai-turns";
import { useSlowCall } from "@/lib/use-slow-call";
import { makeFromWork } from "./actions";
import { MAX_SOURCE, type MakeKind } from "./make";

// Buttons on notes, the user's own too, or a reviewer that make flashcards or a quiz from its text,
// saved as a new work that opens next. Only the text goes to the AI.
export function MakeFromWork({
  workId,
  text,
  aiOn,
  left: leftToday,
}: {
  workId: string;
  text: string;
  aiOn: boolean;
  // How many the user has left today.
  left?: ReactNode;
}) {
  const [making, setMaking] = useState<MakeKind>();
  const [error, setError] = useState<string>();
  // What is left after a try with no answer. It is newer than `leftToday`.
  const [share, setShare] = useState<AiShare>();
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
      setShare(undefined);
      setCutId(undefined);
      setReadyId(undefined);
      setOpening(false);
    },
    [],
  );
  if (!aiOn) return null;
  const tooLong = text.trim().length > MAX_SOURCE;
  const busy = pending || opening;
  const isUsedUp = share !== undefined && share.left <= 0;

  const make = (kind: MakeKind) => {
    setError(undefined);
    setShare(undefined);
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
        setShare(result.share);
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
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="make.title" />
      </h2>
      <p id={`${id}-note`} className="text-muted-foreground">
        <Say k={tooLong ? "make.tooLong" : "make.note"} />
      </p>
      {!tooLong && (
        <>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={busy || isUsedUp}
              aria-describedby={`${id}-note`}
              onClick={() => make("flashcards")}
            >
              <Say k={busy && making === "flashcards" ? "make.making" : "make.flashcards"} />
            </Button>
            <Button
              variant="outline"
              disabled={busy || isUsedUp}
              aria-describedby={`${id}-note`}
              onClick={() => make("quiz")}
            >
              <Say k={busy && making === "quiz" ? "make.making" : "make.quiz"} />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground empty:hidden">
            {share
              ? !share.sharedUsedUp && <Say k="fill.aiLeft" args={[share.left, share.limit]} />
              : leftToday}
          </p>
        </>
      )}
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

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import { AiAgeCheck, useAgeCheck } from "@/components/ai-age-check";
import { ErrorText } from "@/components/error-text";
import { today as dayToday } from "@/lib/day";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import type { AiShare } from "@/db/ai-turns";
import { useFreshCount } from "@/lib/ai/use-fresh-count";
import { useSlowCall } from "@/lib/use-slow-call";
import { makeFromWork } from "./actions";
import { MAX_SOURCE, type MakeKind } from "./make";

// Buttons on notes, the user's own too, or a reviewer that make flashcards or a quiz from its text,
// saved as a new work that opens next, or goes in the study set. Only the text goes to the AI.
export function MakeFromWork({
  workIds,
  length,
  setId,
  userId,
  today,
  children,
}: {
  // One work, or several of a study set, with how long their text is together.
  workIds: string[];
  length: number;
  // The study set that gets what is made. The user stays on its page then.
  setId?: string;
  // Not known yet while the count is on its way, so the buttons wait.
  userId?: string;
  // What the user has left today, or null when the count failed.
  today?: AiShare | null;
  // Shown above the buttons, such as which works to use.
  children?: ReactNode;
}) {
  const [making, setMaking] = useState<MakeKind>();
  const [error, setError] = useState<string>();
  // What is left after a try with no answer. It is newer than `today`.
  const [share, setShare] = useState<AiShare>();
  // A count that came from the server since then is newer still.
  const [given, setGiven] = useState(today);
  if (given !== today) {
    setGiven(today);
    setShare(undefined);
  }
  const now = share ?? today;
  const isUsedUp = Boolean(now && now.left <= 0);
  useFreshCount(isUsedUp);
  // A new work whose answer stopped before the end, to check before using it.
  const [cutId, setCutId] = useState<string>();
  // A new work that was ready only after the user left the page.
  const [readyId, setReadyId] = useState<string>();
  // The new work is on its way, so a second tap must not make another.
  const [opening, setOpening] = useState(false);
  const { pending, call } = useSlowCall();
  const router = useRouter();
  const id = useId();
  const age = useAgeCheck(userId ?? "");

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
  const tooLong = length > MAX_SOURCE;
  const busy = pending || opening;
  const isOff = !userId || workIds.length === 0 || busy || isUsedUp || age.isMissing;
  const why = [`${id}-note`, `${id}-left`, userId && age.describedBy].filter(Boolean).join(" ");

  const make = (kind: MakeKind) => {
    if (!age.isAdult) return;
    setError(undefined);
    setShare(undefined);
    setCutId(undefined);
    setReadyId(undefined);
    setMaking(kind);
    call(async (left) => {
      try {
        const result = await makeFromWork({
          adult: true,
          workIds,
          setId,
          kind,
          savedOn: dayToday(),
        });
        // After leaving the page, opening the new work would pull the user away from
        // where they are now. A link to it waits here for when they come back.
        if (left()) {
          if (result.id) {
            (result.cut ? setCutId : setReadyId)(result.id);
            setError(result.error);
          }
          return;
        }
        if (result.id && result.cut) {
          setCutId(result.id);
        } else if (result.id && setId) {
          setReadyId(result.id);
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
        <Say k={setId ? "sets.makeTitle" : "make.title"} />
      </h2>
      <p id={`${id}-note`} className="text-muted-foreground">
        <Say k={tooLong ? "make.tooLong" : setId ? "sets.makeNote" : "make.note"} />
      </p>
      {children}
      {!tooLong && (
        <>
          {userId && <AiAgeCheck age={age} />}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              disabled={isOff}
              aria-describedby={why}
              onClick={() => make("flashcards")}
            >
              <Say k={busy && making === "flashcards" ? "make.making" : "make.flashcards"} />
            </Button>
            <Button
              variant="outline"
              disabled={isOff}
              aria-describedby={why}
              onClick={() => make("quiz")}
            >
              <Say k={busy && making === "quiz" ? "make.making" : "make.quiz"} />
            </Button>
          </div>
          <p id={`${id}-left`} className="text-sm text-muted-foreground empty:hidden">
            {/* After a try, its error says that the shared ones are used up. */}
            {now &&
              (now.sharedUsedUp ? (
                !share && <Say k="msg.aiSharedUsedUpShort" />
              ) : (
                <Say k="fill.aiLeft" args={[now.left, now.limit]} />
              ))}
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

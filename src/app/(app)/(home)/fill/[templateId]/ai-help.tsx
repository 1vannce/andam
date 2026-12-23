"use client";

import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button, WRAPPING } from "@/components/ui/button";
import type { AiShare } from "@/db/ai-turns";
import { draftsCleared, read, store, useStored } from "@/lib/device-store";
import { useSlowCall } from "@/lib/use-slow-call";
import { cn } from "@/lib/utils";
import { writeWithAi } from "./actions";

const CONNECTION =
  "That did not work. Check your connection and try again. If it keeps happening, reload the page.";

// A draft for someone with no AI app: one link, which opens a card. The server builds the
// prompt from the typed task and asks a free AI, and the draft goes in the answer box to check
// and save. The ticked files and notes are never sent.
export function AiHelp({
  templateId,
  spaceId,
  details,
  initialShare,
  ready,
  answerKey,
  beforeKey,
  onAnswer,
  onWriting,
}: {
  templateId: string;
  spaceId: string | null;
  details: string;
  initialShare: AiShare;
  // Checks that a task is typed, and shows the message if not.
  ready: () => boolean;
  // Called when an answer came, after it is in the answer box.
  onAnswer: () => void;
  onWriting: (writing: boolean) => void;
  // Where the answer box keeps its text, and where the text it had before the AI's
  // answer is kept, on this device, so it can be put back.
  answerKey: string;
  beforeKey: string;
}) {
  const { pending, call } = useSlowCall();
  const [share, setShare] = useState(initialShare);
  // Next.js keeps this page after leaving it, so a newer count from the server wins, such
  // as when someone's turn was given back or a new day began.
  const [given, setGiven] = useState(initialShare);
  if (given !== initialShare) {
    setGiven(initialShare);
    setShare(initialShare);
  }
  const [opened, setOpened] = useState<boolean>();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<"done" | "cut">();
  const replaced = useStored(beforeKey);
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setDone(undefined);
    },
    [],
  );

  function write() {
    if (!ready()) return;
    setError(undefined);
    setDone(undefined);
    onWriting(true);
    call(async (left) => {
      const signedOut = draftsCleared();
      try {
        const result = await writeWithAi({ templateId, spaceId, details });
        if (result.share) setShare(result.share);
        // Before the return below: with Save waiting on this, the page would be stuck.
        onWriting(false);
        // Signing out removed this device's drafts, so the answer is not put back.
        if (signedOut()) return;
        // The answer is still wanted after leaving the page. Its messages are not.
        if (result.answer) {
          // Read now, so text typed while the AI was writing is kept too.
          const before = read(answerKey);
          store(beforeKey, before?.trim() ? before : null);
          store(answerKey, result.answer);
          onAnswer();
          if (!left()) setDone(result.cut ? "cut" : "done");
        } else if (!left()) {
          setError(result.error);
        }
      } catch {
        onWriting(false);
        if (!left()) setError(CONNECTION);
      }
    });
  }

  // A put-back answer waits here too, so the card is open after a reload.
  const isOpen = opened ?? Boolean(replaced);

  return (
    <div className="space-y-3">
      <Button
        data-tour="fill-ai"
        variant="ghost"
        className={cn(WRAPPING, "-ml-3 px-3 text-left")}
        aria-expanded={isOpen}
        aria-controls={`${id}-card`}
        onClick={() => setOpened(!isOpen)}
      >
        <Say k="fill.aiOpen" />
        <CaretDownIcon aria-hidden data-icon="inline-end" className={cn(isOpen && "rotate-180")} />
      </Button>
      <section
        id={`${id}-card`}
        hidden={!isOpen}
        aria-labelledby={`${id}-title`}
        className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <h2 id={`${id}-title`} className="text-xl font-semibold">
          <Say k="fill.aiTitle" />
        </h2>
        <p>
          <Say k="fill.aiReads" />
        </p>
        <p className="text-muted-foreground">
          <Say k="fill.aiNote" />
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={write}
            disabled={pending || share.left <= 0}
            aria-describedby={`${id}-left`}
          >
            <Say k={pending ? "fill.aiWriting" : "fill.aiWrite"} />
          </Button>
          {!share.sharedUsedUp && (
            <p id={`${id}-left`} className="text-sm text-muted-foreground">
              <Say k="fill.aiLeft" args={[share.left, share.limit]} />
            </p>
          )}
        </div>
        <div role="status" className="space-y-3 empty:hidden">
          {share.sharedUsedUp && (
            <p id={`${id}-left`}>
              <Say k="fill.aiSharedUsedUp" />
            </p>
          )}
          {done && (
            <p className="font-semibold">
              <Say k={done === "done" ? "fill.aiDone" : "fill.aiCut"} />
            </p>
          )}
        </div>
        {replaced && (
          <Button
            variant="ghost"
            className="-ml-3 px-3"
            onClick={() => {
              store(answerKey, replaced);
              store(beforeKey, null);
              setDone(undefined);
              setOpened(true);
            }}
          >
            <Say k="fill.aiUndo" />
          </Button>
        )}
        <ErrorText>{error}</ErrorText>
      </section>
    </div>
  );
}

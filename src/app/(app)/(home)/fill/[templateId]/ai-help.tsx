"use client";

import { SparkleIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useState, useTransition } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { writeWithAi } from "./actions";

const CONNECTION =
  "That did not work. Check your connection and try again. If it keeps happening, reload the page.";

// Built-in AI help: the server builds the same prompt as "Copy prompt" and asks a
// free AI for the answer, which goes in the answer box to check and save. It sends
// the typed task only, never the subject's files.
export function AiHelp({
  templateId,
  spaceId,
  details,
  results,
  initialLeft,
  limit,
  ready,
  currentAnswer,
  onAnswer,
}: {
  templateId: string;
  spaceId: string | null;
  details: string;
  // Parts the AI copies from the user's own results, which it cannot see here.
  results: string[];
  initialLeft: number;
  limit: number;
  // Checks that a task is typed, and shows the message if not.
  ready: () => boolean;
  // What is in the answer box now. An AI answer takes its place, with a way back.
  currentAnswer: string;
  onAnswer: (answer: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [left, setLeft] = useState(initialLeft);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<"done" | "cut">();
  // The answer that was in the box before the AI's, so it can be put back.
  const [replaced, setReplaced] = useState<string>();
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setDone(undefined);
      setReplaced(undefined);
    },
    [],
  );

  function write() {
    if (!ready()) return;
    setError(undefined);
    setDone(undefined);
    setReplaced(undefined);
    const before = currentAnswer.trim() ? currentAnswer : undefined;
    startTransition(async () => {
      try {
        const result = await writeWithAi({ templateId, spaceId, details });
        if (result.left !== undefined) setLeft(result.left);
        if (result.answer) {
          onAnswer(result.answer);
          setReplaced(before);
          setDone(result.cut ? "cut" : "done");
        } else {
          setError(result.error);
        }
      } catch {
        setError(CONNECTION);
      }
    });
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="fill.ai" />
      </h2>
      <p className="text-muted-foreground">
        <Say k="fill.aiNote" />
        {results.length > 0 && (
          <>
            {" "}
            <Say k="fill.aiNoResults" args={[results.join(", ")]} />
          </>
        )}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          variant="outline"
          className="w-full sm:w-auto"
          onClick={write}
          disabled={pending || left <= 0}
          aria-describedby={`${id}-left`}
        >
          <SparkleIcon aria-hidden data-icon="inline-start" />
          <Say k={pending ? "fill.aiWriting" : "fill.aiWrite"} />
        </Button>
        <p id={`${id}-left`} className="text-sm text-muted-foreground">
          <Say k="fill.aiLeft" args={[left, limit]} />
        </p>
      </div>
      <div role="status" className="empty:hidden">
        {done === "done" && (
          <p className="font-semibold">
            <Say k="fill.aiDone" />
          </p>
        )}
        {done === "cut" && (
          <p className="font-semibold">
            <Say k="fill.aiCut" />
          </p>
        )}
      </div>
      {replaced && (
        <Button
          variant="ghost"
          className="-ml-3 px-3"
          onClick={() => {
            onAnswer(replaced);
            setReplaced(undefined);
            setDone(undefined);
          }}
        >
          <Say k="fill.aiUndo" />
        </Button>
      )}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

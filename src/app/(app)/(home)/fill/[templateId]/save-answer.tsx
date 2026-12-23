"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useState } from "react";
import { AnswerCheck } from "@/components/answer-check";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AnswerCheck as Found, NeededHeading } from "@/lib/check-answer";
import { read, store, useStored } from "@/lib/device-store";
import { today } from "@/lib/day";
import { useCopy } from "@/lib/use-copy";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { saveWork } from "../../../items/actions";

// Takes the AI's answer back and saves it. Until then the text stays on this device,
// since a phone often reloads the page after a visit to the chat app.
export function SaveAnswer({
  titleKey,
  answerKey,
  templateKind,
  templateId,
  results,
  headings,
  spaceId,
  writing,
  onSaved,
}: {
  titleKey: string;
  answerKey: string;
  templateKind: string;
  templateId: string;
  // Parts the AI copied from the user's own results. Saving needs a check first.
  results: string[];
  headings: NeededHeading[];
  spaceId: string | null;
  // The built-in AI is writing in the answer box, so it is not ready to save.
  writing: boolean;
  // The saved answer has left the box.
  onSaved: () => void;
}) {
  const title = useStored(titleKey) ?? "";
  const answer = useStored(answerKey) ?? "";
  const { pending, error, save } = useSave();
  const router = useRouter();
  const id = useId();
  const t = useText();
  const { copied, copy } = useCopy();
  // The check is for this answer only: a new answer, or leaving the page, clears it.
  const [checkedFor, setCheckedFor] = useState<string>();
  useLayoutEffect(() => () => setCheckedFor(undefined), []);

  const found = useCheck(answer, headings, writing);

  async function saveAnswer() {
    const result = await saveWork({
      title,
      text: answer,
      templateKind,
      templateId,
      spaceId,
      savedOn: today(),
    });
    if (result.id) {
      router.push(`/items/${result.id}`);
      // Text that came in since, typed or from another tab, stays in the boxes.
      if (read(titleKey) === title) store(titleKey, null);
      if (read(answerKey) === answer) {
        store(answerKey, null);
        onSaved();
      }
    }
    return result;
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        save(saveAnswer);
      }}
    >
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">
          <Say k="answer.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="answer.text" />
        </p>
      </div>
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-semibold">
          <Say k="work.title" />
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => store(titleKey, event.target.value || null)}
          placeholder={t("answer.titleExample")}
          required
          maxLength={200}
          autoComplete="off"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor={`${id}-answer`} className="block font-semibold">
          <Say k="answer.label" />
        </label>
        <Textarea
          id={`${id}-answer`}
          value={answer}
          onChange={(event) => store(answerKey, event.target.value || null)}
          required
          className="field-sizing-fixed h-56"
        />
      </div>
      {found && (
        <section className="space-y-2 rounded-lg bg-muted px-4 py-3">
          <h3 className="font-semibold">
            <Say k="checkAnswer.title" />
          </h3>
          <AnswerCheck found={found} />
        </section>
      )}
      {results.length > 0 && (
        <label className="flex min-h-12 items-start gap-3">
          <input
            type="checkbox"
            required
            checked={checkedFor === answer}
            onChange={(event) => setCheckedFor(event.target.checked ? answer : undefined)}
            className="mt-1 size-5 shrink-0 accent-primary"
          />
          <span>
            <Say k="answer.checked" args={[results.join(", ")]} />
          </span>
        </label>
      )}
      {answer.trim() && (
        <div className="space-y-2">
          <p>
            <Say k="answer.sayAi" />
          </p>
          <p className="rounded-lg bg-muted px-4 py-3 wrap-anywhere select-all">
            <Say k="answer.sayAiLine" />
          </p>
          <Button variant="outline" onClick={() => copy(t("answer.sayAiLine"))}>
            <Say k="answer.sayAiCopy" />
          </Button>
          <p role="status" className="text-muted-foreground empty:hidden">
            {copied && (
              <Say k={copied === "copied" ? "answer.sayAiCopied" : "answer.sayAiBlocked"} />
            )}
          </p>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending || writing}>
        <Say k={pending ? "common.saving" : "common.save"} />
      </Button>
    </form>
  );
}

// How long the answer must stay the same before it is checked.
const STILL = 400;

// What the check found in the pasted answer, once it is still. It only informs: saving never
// waits for it. The reader of Markdown loads with it, since most visits end before this.
function useCheck(answer: string, headings: NeededHeading[], writing: boolean) {
  const [checked, setChecked] = useState<{ answer: string; found: Found }>();
  const has = answer.trim() !== "" && !writing;
  useEffect(() => {
    if (!has) return;
    let left = false;
    const timer = setTimeout(async () => {
      try {
        const { checkAnswer } = await import("@/lib/check-answer");
        if (!left) setChecked({ answer, found: checkAnswer(answer, headings) });
      } catch {
        // Offline before the check has loaded. Saving works without it.
      }
    }, STILL);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [answer, headings, has]);
  // While typing, the last one stays, so the page does not jump.
  return has ? checked?.found : undefined;
}

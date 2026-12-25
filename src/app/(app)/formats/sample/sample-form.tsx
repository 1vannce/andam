"use client";

import { SparkleIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AiAgeCheck, useAgeCheck } from "@/components/ai-age-check";
import { ErrorText } from "@/components/error-text";
import { FilePicker } from "@/components/file-picker";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Button, WRAPPING } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AiShare } from "@/db/ai-turns";
import { draftKey, draftsCleared, read, store, useStored } from "@/lib/device-store";
import { soundsLikeOwnWork } from "@/lib/own-work";
import { itemsToLines } from "@/lib/page-lines";
import { readFormatAnswer, samplePrompt, type ReadFormat } from "@/lib/sample-format";
import { useCopy } from "@/lib/use-copy";
import { useFileReader } from "@/lib/use-file-reader";
import { useFreshCount } from "@/lib/ai/use-fresh-count";
import { useSlowCall } from "@/lib/use-slow-call";
import { useText } from "@/lib/use-text";
import {
  MAX_FORMAT_NAME,
  MAX_PART_INSTRUCTIONS,
  MAX_PART_TITLE,
  MAX_PARTS,
  MAX_RULE,
  MAX_RULES,
} from "../limits";
import { readDraft, toDraft } from "../new/format-draft";
import { newFormatKey } from "../new/use-format-draft";
import { OwnFormatForm } from "../own-format-form";
import { formatFromSample } from "./actions";

const LIMITS = {
  name: MAX_FORMAT_NAME,
  title: MAX_PART_TITLE,
  instructions: MAX_PART_INSTRUCTIONS,
  parts: MAX_PARTS,
  rule: MAX_RULE,
  rules: MAX_RULES,
};

// A teacher's instructions or sample become a format: the text is read on the device, the
// user takes out what is private, an AI finds the parts, and the user checks them before
// saving. It works with the built-in AI off too, with Copy prompt and the answer pasted back.
// All of it stays on this device until the format is saved, since a phone often reloads the
// page after a visit to the chat app.
export function SampleForm({
  userId,
  initialShare,
}: {
  userId: string;
  initialShare: AiShare | null;
}) {
  const sampleKey = draftKey(userId, "sample", "text");
  const answerKey = draftKey(userId, "sample", "answer");
  // The answer the parts were read from. The box can hold another one by now.
  const partsKey = draftKey(userId, "sample", "parts");
  // The parts as she changed them. Only there once she changed something.
  const changedKey = newFormatKey(userId, "sample");
  const sample = useStored(sampleKey) ?? "";
  const answer = useStored(answerKey) ?? "";
  const parts = useStored(partsKey);
  const isChanged = useStored(changedKey) != null;
  const found = useMemo(() => (parts ? readFormatAnswer(parts, LIMITS) : null), [parts]);

  // She went back from the parts to the instructions.
  const [isBack, setIsBack] = useState(false);
  // Saved, and its page is on the way. Its paper stays on the screen until then.
  const [added, setAdded] = useState<ReadFormat>();
  // An answer whose parts would take the place of the ones she changed.
  const [replacing, setReplacing] = useState<string>();
  const [startingOver, setStartingOver] = useState(false);
  const [notRead, setNotRead] = useState(false);
  // The answers that stopped before their end. All of them, since the parts of an older one
  // can stay when a newer one comes.
  const [cutAnswers, setCutAnswers] = useState<string[]>([]);
  const [share, setShare] = useState(initialShare);
  // Next.js keeps this page after leaving it, so a newer count from the server wins, such
  // as when someone's turn was given back or a new day began.
  const [given, setGiven] = useState(initialShare);
  if (given !== initialShare) {
    setGiven(initialShare);
    setShare(initialShare);
  }
  const isUsedUp = share !== null && share.left <= 0;
  useFreshCount(isUsedUp);
  const [error, setError] = useState<string>();
  const { copied, copy } = useCopy();
  const { pending, call } = useSlowCall();
  const reader = useFileReader();
  const age = useAgeCheck(userId);
  const prompt = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setIsBack(false);
      setAdded(undefined);
      setReplacing(undefined);
      setStartingOver(false);
      setNotRead(false);
      setError(undefined);
    },
    [],
  );

  // The question can be far below the button that was tapped.
  const question = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (replacing !== undefined) question.current?.focus();
  }, [replacing]);

  // The prompt shows only once copying was blocked, so it is selected after that. The button
  // selects it on a later try.
  useEffect(() => {
    if (copied === "blocked") prompt.current?.select();
  }, [copied]);

  // What was said or asked about the boxes as they were.
  function forget() {
    setNotRead(false);
    setReplacing(undefined);
    setStartingOver(false);
  }

  // These two read the device now, since they can run a minute after the tap.
  function open(text: string) {
    if (read(partsKey) !== text) {
      store(changedKey, null);
      store(partsKey, text);
    }
    forget();
    setIsBack(false);
    scrollTo({ top: 0 });
  }

  function show(text: string) {
    forget();
    if (!readFormatAnswer(text, LIMITS)) return setNotRead(true);
    if (read(partsKey) !== text && read(changedKey) !== null) return setReplacing(text);
    open(text);
  }

  function ask() {
    if (!age.isAdult) return;
    forget();
    setError(undefined);
    call(async (left) => {
      const signedOut = draftsCleared();
      try {
        const result = await formatFromSample({ adult: true, sample });
        if (result.share) setShare(result.share);
        // Signing out removed this device's drafts, so the answer is not put back.
        if (signedOut()) return;
        // The answer is still wanted after leaving the page, so it waits in its box. There
        // an answer that is not a format can be seen too. One she pasted meanwhile wins.
        const isPasted = (read(answerKey) ?? "") !== answer;
        if (result.answer && !isPasted) store(answerKey, result.answer);
        const { answer: text, cut } = result;
        if (text && cut) setCutAnswers((all) => [...all, text]);
        if (left()) return;
        setError(result.error);
        if (result.answer && !isPasted) show(result.answer);
      } catch {
        if (!left()) {
          setError(
            "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
          );
        }
      }
    });
  }

  const format = added ?? (isBack ? null : found);
  if (format) {
    return (
      <OwnFormatForm
        userId={userId}
        format={format}
        from="sample"
        note={
          <div className="space-y-3 rounded-xl bg-muted p-4">
            <p role="status" className="font-semibold">
              <Say k="sample.check" />
            </p>
            {parts && cutAnswers.includes(parts) && (
              <p role="status">
                <Say k="sample.cut" />
              </p>
            )}
            <OwnWork key={parts} format={format} changedKey={changedKey} />
            <Button
              variant="outline"
              onClick={() => {
                setIsBack(true);
                scrollTo({ top: 0 });
              }}
            >
              <Say k="sample.back" />
            </Button>
          </div>
        }
        onAdded={() => {
          // Changed while the save was on its way, so it all stays.
          if (read(changedKey) !== null) return;
          reader.stop();
          setAdded(format);
          store(partsKey, null);
          if (read(sampleKey) === sample) store(sampleKey, null);
          if (read(answerKey) === answer) store(answerKey, null);
        }}
      />
    );
  }

  const empty = sample.trim() === "";
  // The parts must not open, or be cleared, while an answer that can replace them is coming.
  const wait = (name: string) => (
    <p id={`${id}-${name}-wait`} className="text-muted-foreground empty:hidden">
      {pending && <Say k="sample.wait" />}
    </p>
  );
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k="sample.title" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="sample.text" />
        </p>
      </div>

      {found && (
        <div className="space-y-3 rounded-xl bg-muted p-4">
          <p className="font-semibold">
            <Say k={isChanged ? "sample.partsChanged" : "sample.partsKept"} />
          </p>
          <Button
            variant="outline"
            disabled={pending}
            aria-describedby={`${id}-open-wait`}
            onClick={() => open(parts!)}
          >
            <Say k="sample.open" />
          </Button>
          {wait("open")}
        </div>
      )}

      <section className="space-y-3">
        <h2 id={`${id}-file-label`} className="text-xl font-semibold">
          <Say k="sample.add" />
        </h2>
        <p id={`${id}-file-note`} className="text-muted-foreground">
          <Say k="sample.addNote" />
        </p>
        <FilePicker
          id={`${id}-file`}
          labelId={`${id}-file-label`}
          describedBy={`${id}-file-note`}
          reader={reader}
          onPick={(files) => reader.read(files, (pages) => store(sampleKey, itemsToLines(pages).trim() || null))}
        />
        <label htmlFor={`${id}-sample`} className="block font-semibold">
          <Say k="sample.textLabel" />
        </label>
        <p id={`${id}-sample-note`} className="text-muted-foreground">
          <Say k="sample.private" /> <Say k="fill.noNames" />
        </p>
        <Textarea
          id={`${id}-sample`}
          value={sample}
          onChange={(event) => {
            store(sampleKey, event.target.value || null);
            setStartingOver(false);
          }}
          aria-describedby={`${id}-sample-note`}
          rows={10}
          className="min-h-40 bg-card"
        />
      </section>

      {share && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">
            <Say k="sample.ai" />
          </h2>
          <AiAgeCheck age={age} />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              className="w-full sm:w-auto"
              disabled={empty || pending || isUsedUp || age.isMissing}
              aria-describedby={[
                age.describedBy,
                `${id}-ask-why ${id}-ask-shared ${id}-ask-error`,
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={ask}
            >
              <SparkleIcon aria-hidden data-icon="inline-start" />
              <Say k={pending ? "sample.asking" : "sample.ask"} />
            </Button>
            {!share.sharedUsedUp && (
              <p className="text-sm text-muted-foreground">
                <Say k="fill.aiLeft" args={[share.left, share.limit]} />
              </p>
            )}
          </div>
          {/* Why the button is off. The two lines below say it too, when they show. */}
          <p id={`${id}-ask-why`} className="text-muted-foreground empty:hidden">
            {isUsedUp
              ? !share.sharedUsedUp && !error && <Say k="msg.aiUsedUp" />
              : empty && <Say k="msg.sampleEmpty" />}
          </p>
          <p id={`${id}-ask-shared`} role="status" className="empty:hidden">
            {share.sharedUsedUp && <Say k="fill.aiSharedUsedUp" />}
          </p>
          <ErrorText id={`${id}-ask-error`}>{error}</ErrorText>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          <Say k={share ? "sample.own" : "sample.ownOnly"} />
        </h2>
        <p className="text-muted-foreground">
          <Say k="sample.ownNote" />
        </p>
        <Button
          variant="outline"
          className="max-sm:w-full"
          disabled={empty}
          aria-describedby={`${id}-copy-why`}
          onClick={async () => {
            await copy(samplePrompt(sample));
            prompt.current?.select();
          }}
        >
          <Say k="fill.copy" />
        </Button>
        <p id={`${id}-copy-why`} className="text-muted-foreground empty:hidden">
          {empty && <Say k="msg.sampleEmpty" />}
        </p>
        <p role="status" className="empty:hidden">
          {copied && <Say k={copied === "copied" ? "sample.copied" : "sample.copyBlocked"} />}
        </p>
        {copied === "blocked" && (
          <Textarea
            ref={prompt}
            readOnly
            value={samplePrompt(sample)}
            aria-labelledby={`${id}-file-label`}
            rows={6}
            className="bg-card"
          />
        )}
        <label htmlFor={`${id}-answer`} className="block font-semibold">
          <Say k="sample.answer" />
        </label>
        <p id={`${id}-answer-note`} className="text-muted-foreground">
          <Say k="sample.pasteAll" />
        </p>
        <Textarea
          id={`${id}-answer`}
          value={answer}
          onChange={(event) => {
            store(answerKey, event.target.value || null);
            forget();
          }}
          aria-describedby={`${id}-answer-note`}
          rows={6}
          className="bg-card"
        />
        <p role="alert" className="text-destructive empty:hidden">
          {notRead && <Say k="sample.notRead" />}
        </p>
        {replacing === undefined ? (
          <>
            <Button
              key="show"
              variant={share ? "outline" : "default"}
              className="max-sm:w-full"
              disabled={pending || answer.trim() === ""}
              aria-describedby={`${id}-${pending ? "show-wait" : "answer-note"}`}
              onClick={() => show(answer)}
            >
              <Say k="sample.read" />
            </Button>
            {wait("show")}
          </>
        ) : (
          <div className="space-y-3 rounded-xl bg-muted p-4">
            <p ref={question} tabIndex={-1} className="font-semibold outline-none">
              <Say k="sample.replace" />
            </p>
            <div className="flex flex-wrap gap-3">
              <Button key="replace" variant="destructive" onClick={() => open(replacing)}>
                <Say k="sample.replaceSure" />
              </Button>
              <Button key="keep" variant="outline" onClick={() => open(parts ?? replacing)}>
                <Say k="formats.keep" />
              </Button>
            </div>
          </div>
        )}
      </section>

      {(sample || answer || parts) && (
        <section className="space-y-2 border-t border-border pt-6">
          <p className="text-muted-foreground">
            <Say k="note.kept" />
          </p>
          <Button
            variant={startingOver ? "destructive" : "outline"}
            disabled={pending}
            aria-describedby={`${id}-over-wait`}
            onClick={() => {
              if (!startingOver) return setStartingOver(true);
              // A file still being read would put its text back in the box.
              reader.stop();
              for (const key of [sampleKey, answerKey, partsKey, changedKey]) store(key, null);
              forget();
              setError(undefined);
              scrollTo({ top: 0 });
            }}
          >
            <Say k={startingOver ? "own.startOverSure" : "load.startOver"} />
          </Button>
          {wait("over")}
        </section>
      )}
    </div>
  );
}

// The parts the AI gave to itself that sound like the user's own work, each with a button
// that makes it hers. Nothing changes without a tap.
function OwnWork({ format, changedKey }: { format: ReadFormat; changedKey: string }) {
  const t = useText();
  const kept = useStored(changedKey);
  const draft = useMemo(() => readDraft(kept) ?? toDraft(format), [kept, format]);
  // Only the AI's own parts, so the note does not come and go while she types a new one.
  const found = new Set(format.sections.filter(soundsLikeOwnWork).map(({ title }) => title));
  const left = draft.parts.filter(({ title, blank }) => blank === "ai" && found.has(title));
  // A new object for each tap, so focus moves for the same part again too.
  const [changed, setChanged] = useState<{ key: number; title: string }>();
  // She can change it back below, or remove it.
  const isStillHers = draft.parts.some(
    ({ key, blank }) => key === changed?.key && blank === "result",
  );
  // The button that was tapped goes away, so focus goes to what it did.
  const done = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (changed) done.current?.focus();
  }, [changed]);
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setChanged(undefined), []);

  return (
    <>
      {changed && isStillHers && (
        <p ref={done} tabIndex={-1} className="wrap-anywhere outline-none">
          <Say k="sample.mineDone" args={[changed.title]} />
        </p>
      )}
      {left.length > 0 && (
        <>
          <p>
            <Say k="sample.mine" />
          </p>
          <ul className="space-y-3">
            {left.map(({ key, title }) => (
              <li key={key} className="space-y-1">
                <p className="font-semibold wrap-anywhere">{title}</p>
                <Button
                  variant="outline"
                  className={WRAPPING}
                  aria-label={`${t("own.byResult")}: ${title}`}
                  onClick={() => {
                    const parts = draft.parts.map((part) =>
                      part.key === key && part.blank !== "saved"
                        ? { ...part, blank: "result" as const }
                        : part,
                    );
                    store(changedKey, JSON.stringify({ ...draft, parts }));
                    setChanged({ key, title });
                  }}
                >
                  <Say k="own.byResult" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

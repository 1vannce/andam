"use client";

import { SparkleIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { FilePicker } from "@/components/file-picker";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AiShare } from "@/db/ai-turns";
import { itemsToLines } from "@/lib/page-lines";
import { readFormatAnswer, samplePrompt, type ReadFormat } from "@/lib/sample-format";
import { useCopy } from "@/lib/use-copy";
import { useFileReader } from "@/lib/use-file-reader";
import { useSlowCall } from "@/lib/use-slow-call";
import {
  MAX_FORMAT_NAME,
  MAX_PART_INSTRUCTIONS,
  MAX_PART_TITLE,
  MAX_PARTS,
  MAX_RULE,
  MAX_RULES,
} from "../limits";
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

// An instructor's sample becomes a format: its text is read on the device, the user takes out
// what is private, an AI lists the parts, and the user checks them before saving. It works
// with the built-in AI off too, with Copy prompt and the answer pasted back.
export function SampleForm({ initialShare }: { initialShare: AiShare | null }) {
  const [sample, setSample] = useState("");
  const [answer, setAnswer] = useState("");
  const [format, setFormat] = useState<ReadFormat>();
  const [notRead, setNotRead] = useState(false);
  const [share, setShare] = useState(initialShare);
  // Next.js keeps this page after leaving it, so a newer count from the server wins, such
  // as when someone's turn was given back or a new day began.
  const [given, setGiven] = useState(initialShare);
  if (given !== initialShare) {
    setGiven(initialShare);
    setShare(initialShare);
  }
  const [error, setError] = useState<string>();
  const { copied, copy } = useCopy();
  const { pending, call } = useSlowCall();
  const reader = useFileReader();
  const prompt = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  // Next.js keeps this page in memory after leaving it. A sample must not wait there.
  useLayoutEffect(
    () => () => {
      setSample("");
      setAnswer("");
      setFormat(undefined);
      setNotRead(false);
      setError(undefined);
    },
    [],
  );

  // The prompt shows only once copying was blocked, so it is selected after that. The button
  // selects it on a later try.
  useEffect(() => {
    if (copied === "blocked") prompt.current?.select();
  }, [copied]);

  function show(text: string) {
    const read = readFormatAnswer(text, LIMITS);
    setNotRead(!read);
    if (!read) return;
    setFormat(read);
    scrollTo({ top: 0 });
  }

  function ask() {
    setNotRead(false);
    setError(undefined);
    call(async (left) => {
      try {
        const result = await formatFromSample({ sample });
        if (result.share) setShare(result.share);
        // Leaving the page emptied it, so a late answer must not fill it again.
        if (left()) return;
        setError(result.error);
        if (result.error || !result.answer) return;
        // Kept in the box, so an answer that is not a format can be seen.
        setAnswer(result.answer);
        show(result.answer);
      } catch {
        if (!left()) {
          setError(
            "That did not work. Check your connection and try again. If it keeps happening, reload the page.",
          );
        }
      }
    });
  }

  if (format) {
    return (
      <div className="space-y-6">
        <div className="space-y-3 rounded-xl bg-muted p-4">
          <p role="status" className="font-semibold">
            <Say k="sample.check" />
          </p>
          <Button variant="outline" onClick={() => setFormat(undefined)}>
            <Say k="sample.back" />
          </Button>
        </div>
        <OwnFormatForm format={format} />
      </div>
    );
  }

  const empty = sample.trim() === "";
  return (
    <div className="space-y-8">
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
          onPick={(files) => reader.read(files, (pages) => setSample(itemsToLines(pages).trim()))}
        />
        <label htmlFor={`${id}-sample`} className="block font-semibold">
          <Say k="sample.textLabel" />
        </label>
        <p id={`${id}-sample-note`} className="text-muted-foreground">
          <Say k="sample.private" />
        </p>
        <Textarea
          id={`${id}-sample`}
          value={sample}
          onChange={(event) => setSample(event.target.value)}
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              className="w-full sm:w-auto"
              disabled={empty || pending || share.left <= 0}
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
          <p role="status" className="empty:hidden">
            {share.sharedUsedUp && <Say k="fill.aiSharedUsedUp" />}
          </p>
          <ErrorText>{error}</ErrorText>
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
          onClick={async () => {
            await copy(samplePrompt(sample));
            prompt.current?.select();
          }}
        >
          <Say k="fill.copy" />
        </Button>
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
        <Textarea
          id={`${id}-answer`}
          value={answer}
          onChange={(event) => {
            setAnswer(event.target.value);
            setNotRead(false);
          }}
          rows={6}
          className="bg-card"
        />
        <p role="alert" className="text-destructive empty:hidden">
          {notRead && <Say k="sample.notRead" />}
        </p>
        <Button
          variant={share ? "outline" : "default"}
          className="max-sm:w-full"
          disabled={answer.trim() === ""}
          onClick={() => show(answer)}
        >
          <Say k="sample.read" />
        </Button>
      </section>
    </div>
  );
}

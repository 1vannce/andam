"use client";

import { CopyIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ErrorText } from "@/components/error-text";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { draftKey, store, useStored } from "@/lib/device-store";
import { buildPrompt, type PromptInput } from "@/lib/prompt";
import type { BlankKind } from "@/lib/template-sections";
import type { SendFile } from "@/lib/send-files";
import { SaveAnswer } from "./save-answer";
import { SendFiles } from "./send-files";

type Props = {
  userId: string;
  template: PromptInput["template"] & { id: string; kind: string };
  spaces: { id: string; name: string }[];
  // Saved details the template needs that have no value yet, by Space ("" for none).
  missingDetails: Record<string, string[]>;
  // Each Space's uploads, by Space.
  files: Record<string, SendFile[]>;
};

// What each part the AI leaves blank means for the user.
const BLANK_NOTES: Record<BlankKind, string> = {
  saved: "Your saved details go here. The AI leaves it out, so you never type them.",
  file: "Your own photos go here. The AI leaves it blank.",
  result: "Your own results. Attach a photo of them, and the AI copies them exactly.",
};

export function FillForm({ userId, template, spaces, missingDetails, files }: Props) {
  const detailsKey = draftKey(userId, template.id, "details");
  const spaceKey = draftKey(userId, template.id, "space");
  const answerKey = draftKey(userId, template.id, "answer");
  // Set when the prompt is copied, so the place for the answer is still there after
  // a visit to the chat app.
  const askedKey = draftKey(userId, template.id, "asked");
  const details = useStored(detailsKey) ?? "";
  const storedSpaceId = useStored(spaceKey);
  // The stored Space may be archived by now, so look it up in the current list.
  const space = spaces.find(({ id }) => id === storedSpaceId);
  const asked = useStored(askedKey);
  const answer = useStored(answerKey);

  // What the last tap on "Copy prompt" did. Typing again makes it old news.
  const [copy, setCopy] = useState<"copied" | "blocked">();
  const [showPrompt, setShowPrompt] = useState(false);
  const [error, setError] = useState<string>();
  const [cleared, setCleared] = useState<string>();
  const detailsField = useRef<HTMLTextAreaElement>(null);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const id = useId();

  // On a phone the result starts behind the bottom bar, so bring it into view.
  useEffect(() => {
    if (copy === "copied") result.current?.scrollIntoView({ block: "nearest" });
  }, [copy]);

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setCopy(undefined);
      setError(undefined);
      setCleared(undefined);
    },
    [],
  );

  const prompt = buildPrompt({ template, spaceName: space?.name, details });
  // Parts the AI copies from the user's own data, checked before saving.
  const titles = (kind: BlankKind) =>
    template.sections.filter(({ blank }) => blank === kind).map(({ title }) => title);
  const results = titles("result");
  // The user's own photos go in later, so they stay out of the chat.
  const photos = titles("file");
  const missing = missingDetails[space?.id ?? ""] ?? [];

  function change(key: string, value: string) {
    store(key, value || null);
    setCopy(undefined);
    setError(undefined);
    setCleared(undefined);
  }

  // The task must be typed before the prompt is copied or sent.
  function ready() {
    if (details.trim()) return true;
    setError("Type what the task is first.");
    detailsField.current?.focus();
    return false;
  }

  // Before sending files: the prompt is copied too, since some apps leave it out. Not
  // waited for, so the share sheet still opens within the tap.
  function beforeSend() {
    if (!ready()) return false;
    setShowPrompt(true);
    store(askedKey, "1");
    navigator.clipboard.writeText(prompt).catch(() => {});
    return true;
  }

  async function copyPrompt() {
    if (!ready()) return;
    // Put the prompt on the page now, so it can be selected if copying fails.
    flushSync(() => setShowPrompt(true));
    store(askedKey, "1");
    try {
      await navigator.clipboard.writeText(prompt);
      setCopy("copied");
    } catch {
      // Blocked, or the page is not on https. Select it, ready to copy by hand.
      setCopy("blocked");
      promptField.current?.focus();
      promptField.current?.select();
    }
  }

  return (
    <div className="space-y-8">
      <PageTitle>{template.name}</PageTitle>

      {spaces.length > 0 && (
        <div className="space-y-2">
          <label htmlFor={`${id}-space`} className="block font-medium">
            Space (optional)
          </label>
          <NativeSelect
            id={`${id}-space`}
            className="w-full bg-card sm:w-72"
            value={space?.id ?? ""}
            onChange={(event) => change(spaceKey, event.target.value)}
          >
            <NativeSelectOption value="">No Space</NativeSelectOption>
            {spaces.map(({ id, name }) => (
              <NativeSelectOption key={id} value={id}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <label htmlFor={`${id}-details`} className="font-medium">
            What is the task?
          </label>
          {details && (
            <Button
              variant="ghost"
              className="-mr-3 px-3"
              onClick={() => {
                change(detailsKey, "");
                setCleared(details);
                setShowPrompt(false);
              }}
            >
              Clear
            </Button>
          )}
          {cleared && (
            <Button
              variant="ghost"
              className="-mr-3 px-3"
              onClick={() => change(detailsKey, cleared)}
            >
              Undo clear
            </Button>
          )}
        </div>
        <Textarea
          id={`${id}-details`}
          ref={detailsField}
          value={details}
          onChange={(event) => change(detailsKey, event.target.value)}
          placeholder="Example: Make Activity 4 from the photo I attach. Answer every question in simple English."
          aria-describedby={`${id}-kept`}
          aria-invalid={Boolean(error)}
          className="min-h-40 bg-card"
        />
        <p id={`${id}-kept`} className="text-sm text-muted-foreground">
          Kept only on this device, until you clear it or sign out.
        </p>
        <ErrorText>{error}</ErrorText>
      </div>

      {space && (
        <SendFiles
          key={space.id}
          files={files[space.id] ?? []}
          prompt={prompt}
          title={`${template.name} files`}
          onSend={beforeSend}
        />
      )}

      <div className="space-y-5">
        <Button size="lg" className="w-full sm:w-auto" onClick={copyPrompt}>
          <CopyIcon aria-hidden data-icon="inline-start" />
          Copy prompt
        </Button>

        <div ref={result} className="scroll-mb-28 space-y-3">
          <div role="status" className="empty:hidden">
            {copy === "copied" && (
              <p className="text-lg font-semibold">
                Andam na! Copied. Now paste it in your AI chat.
              </p>
            )}
            {copy === "blocked" && (
              <p className="text-lg font-semibold">
                Your browser blocked copying. The prompt is selected below, so
                copy it by hand.
              </p>
            )}
          </div>
          {showPrompt && (
            <p className="rounded-xl bg-accent p-4 text-accent-foreground">
              Attach your photos or files in the chat too. They are not part of
              the prompt.
              {results.length > 0 &&
                ` If your results for ${results.join(", ")} are ready, attach a photo of them too.`}
              {photos.length > 0 &&
                ` Your photos for ${photos.join(", ")} are not needed in the chat.`}
            </p>
          )}
        </div>

        {showPrompt && (
          <div className="space-y-2">
            <label htmlFor={`${id}-prompt`} className="block font-medium">
              Your prompt
            </label>
            <Textarea
              id={`${id}-prompt`}
              ref={promptField}
              readOnly
              value={prompt}
              className="field-sizing-fixed h-72 bg-card text-sm leading-relaxed"
            />
          </div>
        )}
      </div>

      {(asked || answer) && (
        <SaveAnswer
          titleKey={draftKey(userId, template.id, "title")}
          answerKey={answerKey}
          templateKind={template.kind}
          results={results}
          spaceId={space?.id ?? null}
          onSaved={() => store(askedKey, null)}
        />
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Parts in this format</h2>
        <ol className="space-y-2">
          {template.sections.map(({ title, blank }, i) => (
            <li
              key={i}
              className={
                blank
                  ? "rounded-lg border border-dashed border-input px-4 py-3"
                  : "rounded-lg bg-muted px-4 py-3"
              }
            >
              <span className="font-medium">
                {i + 1}. {title}
              </span>
              {blank && (
                <span className="block text-muted-foreground">{BLANK_NOTES[blank]}</span>
              )}
              {blank === "saved" && (
                <SavedNote
                  missing={missing.filter((label) => fields(template.sections[i]).includes(label))}
                />
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

const fields = (section: PromptInput["template"]["sections"][number]) =>
  section.blank === "saved" ? section.fields : [];

function SavedNote({ missing }: { missing: string[] }) {
  return (
    <span className="block text-muted-foreground">
      {missing.length > 0 && `Not saved yet: ${missing.join(", ")}. `}
      <Link href="/settings#saved-details" className="underline underline-offset-4">
        {missing.length > 0 ? "Add them in Settings" : "Change them in Settings"}
      </Link>
    </span>
  );
}

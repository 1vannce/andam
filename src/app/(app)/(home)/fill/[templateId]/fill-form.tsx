"use client";

import { CopyIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ErrorText } from "@/components/error-text";
import { PageTitle } from "@/components/page-title";
import { BLANK_BOX, Paper } from "@/components/paper";
import { Say } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { draftKey, store, useStored } from "@/lib/device-store";
import type { AiShare } from "@/db/ai-turns";
import type { LanguageChoice } from "@/lib/language";
import { buildPrompt, type PromptInput } from "@/lib/prompt";
import type { BlankKind } from "@/lib/template-sections";
import type { SendFile } from "@/lib/send-files";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { AiHelp } from "./ai-help";
import { PickNotes, usePickedNotes, type NoteChoice } from "./pick-notes";
import { SaveAnswer } from "./save-answer";
import { SendFiles } from "./send-files";

type Props = {
  userId: string;
  // The language the AI writes in, from Settings.
  language: LanguageChoice;
  template: PromptInput["template"] & { id: string; kind: string };
  // Made from public sources, so the user checks it against the instructor's own.
  starter?: boolean;
  spaces: { id: string; name: string }[];
  // Saved details the template needs that have no value yet, by Space ("" for none).
  missingDetails: Record<string, string[]>;
  // Each Space's uploads, by Space.
  files: Record<string, SendFile[]>;
  // The user's own notes, newest first.
  notes: NoteChoice[];
  // Built-in AI help and what the user has left today, or null when it is off.
  ai: AiShare | null;
};

// What each part the AI leaves blank means for the user.
const BLANK_NOTES: Record<BlankKind, PlainKey> = {
  saved: "fill.blankSaved",
  file: "fill.blankFile",
  result: "fill.blankResult",
};

export function FillForm({
  userId,
  language,
  template,
  starter = false,
  spaces,
  missingDetails,
  files,
  notes,
  ai,
}: Props) {
  const detailsKey = draftKey(userId, template.id, "details");
  const spaceKey = draftKey(userId, template.id, "space");
  const answerKey = draftKey(userId, template.id, "answer");
  // Set when the prompt is copied, so the place for the answer is still there after
  // a visit to the chat app.
  const askedKey = draftKey(userId, template.id, "asked");
  // The answer box's text from before AI help wrote in it, to put back.
  const beforeKey = draftKey(userId, template.id, "answer-before-ai");
  const details = useStored(detailsKey) ?? "";
  const storedSpaceId = useStored(spaceKey);
  // The stored Space may be archived by now, so look it up in the current list.
  const space = spaces.find(({ id }) => id === storedSpaceId);
  const asked = useStored(askedKey);
  const answer = useStored(answerKey);

  // What the last copy did. Typing again makes it old news. "pdfBlocked" is a blocked
  // copy from "Save as one PDF", whose files are in the PDF and not left behind.
  const [copy, setCopy] = useState<"copied" | "blocked" | "pdfBlocked">();
  const [fileIds, setFileIds] = useState<string[]>([]);
  // What changing the subject unticked, by name.
  const [unticked, setUnticked] = useState<string[]>([]);
  const [showPrompt, setShowPrompt] = useState(false);
  // The prompt's text is folded away unless she opens it, or copying fails.
  const [promptOpen, setPromptOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [cleared, setCleared] = useState<string>();
  const [writing, setWriting] = useState(false);
  const detailsField = useRef<HTMLTextAreaElement>(null);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const id = useId();
  const t = useText();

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
      setUnticked([]);
    },
    [],
  );

  // Notes of the chosen subject, then those with none.
  const picked = usePickedNotes([
    ...notes.filter(({ spaceId }) => space && spaceId === space.id),
    ...notes.filter(({ spaceId }) => spaceId === null),
  ]);
  const spaceFiles = (space && files[space.id]) ?? [];
  const chosenFiles = spaceFiles.filter(({ id }) => fileIds.includes(id));
  const fileNames = chosenFiles.map(({ title }) => title);
  const prompt = buildPrompt({
    template,
    spaceName: space?.name,
    details,
    notes: picked.loaded,
    attached: fileNames,
    language,
  });
  // Parts the AI copies from the user's own data, checked before saving.
  const titles = (kind: BlankKind) =>
    template.sections.filter(({ blank }) => blank === kind).map(({ title }) => title);
  const results = titles("result");
  // The user's own photos go in later, so they stay out of the chat.
  const photos = titles("file");
  const missing = missingDetails[space?.id ?? ""] ?? [];
  // Only Copy prompt leaves the ticked files behind.
  const leftBehind = copy === "copied" || copy === "blocked" ? fileNames : [];

  function change(key: string, value: string) {
    store(key, value || null);
    setCopy(undefined);
    setError(undefined);
    setCleared(undefined);
    setUnticked([]);
  }

  // A tick on a note or a file changes the prompt.
  function onTick() {
    setCopy(undefined);
    setError(undefined);
    setUnticked([]);
  }

  // Another subject has other files and notes, so say which ticks it takes away.
  // Notes with no subject stay.
  function changeSpace(next: string) {
    const gone = picked.notes.filter(
      ({ id, spaceId }) => picked.ids.includes(id) && spaceId !== null && spaceId !== next,
    );
    change(spaceKey, next);
    setUnticked([...fileNames, ...gone.map(({ title }) => title)]);
    setFileIds([]);
    picked.drop(gone.map(({ id }) => id));
  }

  // The task must be typed before the prompt is copied or sent.
  function ready() {
    if (details.trim()) return true;
    setError(t("fill.typeTask"));
    detailsField.current?.focus();
    return false;
  }

  // Puts the prompt on the page and copies it. False when copying is blocked, and then
  // the prompt is open and selected, ready to copy by hand.
  async function copyText(blocked: "blocked" | "pdfBlocked") {
    // On the page now, so it can be selected if copying fails.
    flushSync(() => setShowPrompt(true));
    store(askedKey, "1");
    try {
      await navigator.clipboard.writeText(prompt);
      return true;
    } catch {
      // Blocked, or the page is not on https. At once, since a field in a closed box
      // cannot take the focus.
      flushSync(() => {
        setCopy(blocked);
        setPromptOpen(true);
      });
      promptField.current?.focus();
      promptField.current?.select();
      return false;
    }
  }

  // Before sending files: the prompt is copied too, since some apps leave it out. Not
  // waited for, so the share sheet still opens within the tap.
  function beforeSend() {
    if (!ready()) return false;
    setCopy(undefined);
    setShowPrompt(true);
    store(askedKey, "1");
    navigator.clipboard.writeText(prompt).catch(() => {});
    return true;
  }

  // Before making the one PDF: the prompt is copied, to paste where the PDF is attached.
  // Undefined when the task is not typed yet.
  function beforePdf() {
    if (!ready()) return;
    setCopy(undefined);
    return copyText("pdfBlocked");
  }

  async function copyPrompt() {
    if (!ready()) return;
    if (await copyText("blocked")) setCopy("copied");
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>{template.name}</PageTitle>
        {starter && (
          <p>
            <Say k="module.starter" />
          </p>
        )}
      </div>

      {spaces.length > 0 && (
        <div data-tour="fill-subject" className="space-y-2">
          <label htmlFor={`${id}-space`} className="block font-semibold">
            <Say k="space.optional" />
          </label>
          <NativeSelect
            id={`${id}-space`}
            className="w-full bg-card sm:w-72"
            value={space?.id ?? ""}
            onChange={(event) => changeSpace(event.target.value)}
          >
            <NativeSelectOption value="">{t("space.none")}</NativeSelectOption>
            {spaces.map(({ id, name }) => (
              <NativeSelectOption key={id} value={id}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <p role="status" className="wrap-anywhere text-muted-foreground empty:hidden">
            {unticked.length > 0 && <Say k="fill.unticked" args={[unticked.join(", ")]} />}
          </p>
        </div>
      )}

      <div data-tour="fill-task" className="space-y-2">
        <div className="flex min-h-12 items-center justify-between gap-4">
          <label htmlFor={`${id}-details`} className="font-semibold">
            <Say k="fill.task" />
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
              <Say k="fill.clear" />
            </Button>
          )}
          {cleared && (
            <Button
              variant="ghost"
              className="-mr-3 px-3"
              onClick={() => change(detailsKey, cleared)}
            >
              <Say k="fill.undoClear" />
            </Button>
          )}
        </div>
        <Textarea
          id={`${id}-details`}
          ref={detailsField}
          value={details}
          onChange={(event) => change(detailsKey, event.target.value)}
          placeholder={t("fill.taskExample")}
          aria-describedby={`${id}-kept`}
          aria-invalid={Boolean(error)}
          className="min-h-40 bg-card"
        />
        <p id={`${id}-kept`} className="text-sm text-muted-foreground">
          <Say k="fill.kept" />
        </p>
        <ErrorText>{error}</ErrorText>
      </div>

      <PickNotes picked={picked} onPick={onTick} />

      {(space || picked.loaded.length > 0) && (
        <SendFiles
          key={space?.id}
          files={spaceFiles}
          chosen={chosenFiles}
          onPick={(id, on) => {
            onTick();
            setFileIds((ids) => (on ? [...ids, id] : ids.filter((other) => other !== id)));
          }}
          hasNotes={picked.loaded.length > 0}
          waiting={picked.loading}
          prompt={prompt}
          title={t("fill.filesTitle", template.name)}
          onSend={beforeSend}
          onPdf={beforePdf}
        />
      )}

      <div className="space-y-4">
        {/* Once the answer can be saved, saving it is the main step. */}
        <Button
          variant={asked || answer ? "outline" : "default"}
          className="w-full sm:w-auto"
          onClick={copyPrompt}
          disabled={picked.loading}
          data-tour="fill-copy"
        >
          <CopyIcon aria-hidden data-icon="inline-start" />
          <Say k="fill.copy" />
        </Button>

        <div ref={result} className="scroll-mb-28 space-y-3">
          <div role="status" className="empty:hidden">
            {copy === "copied" && (
              <p className="text-base font-semibold">
                <Say k="fill.copied" />
              </p>
            )}
            {(copy === "blocked" || copy === "pdfBlocked") && (
              <p className="text-base font-semibold">
                <Say k="fill.blocked" />
              </p>
            )}
          </div>
          {showPrompt && (leftBehind.length > 0 || results.length > 0 || photos.length > 0) && (
            <div className="space-y-1 rounded-xl bg-accent p-4 wrap-anywhere text-accent-foreground">
              {leftBehind.length > 0 && (
                <p>
                  <Say k="fill.leftFiles" args={[leftBehind.join(", ")]} />
                </p>
              )}
              {results.length > 0 && (
                <p>
                  <Say k="fill.attachResults" args={[results.join(", ")]} />
                </p>
              )}
              {photos.length > 0 && (
                <p>
                  <Say k="fill.photosNotNeeded" args={[photos.join(", ")]} />
                </p>
              )}
            </div>
          )}
        </div>

        {showPrompt && (
          <details
            open={promptOpen}
            onToggle={(event) => setPromptOpen(event.currentTarget.open)}
          >
            <summary
              id={`${id}-prompt`}
              className="min-h-12 cursor-pointer rounded-lg py-3 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              <Say k="fill.prompt" />
            </summary>
            <Textarea
              aria-labelledby={`${id}-prompt`}
              ref={promptField}
              readOnly
              value={prompt}
              className="field-sizing-fixed h-72 bg-card leading-relaxed"
            />
          </details>
        )}
      </div>

      {ai && (
        <AiHelp
          templateId={template.id}
          spaceId={space?.id ?? null}
          details={details}
          results={results}
          initialShare={ai}
          ready={ready}
          answerKey={answerKey}
          beforeKey={beforeKey}
          onAnswer={() => store(askedKey, "1")}
          onWriting={setWriting}
        />
      )}

      {(asked || answer) && (
        <SaveAnswer
          titleKey={draftKey(userId, template.id, "title")}
          answerKey={answerKey}
          templateKind={template.kind}
          templateId={template.id}
          results={results}
          spaceId={space?.id ?? null}
          writing={writing}
          onSaved={() => {
            store(askedKey, null);
            store(beforeKey, null);
          }}
        />
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          <Say k="fill.parts" />
        </h2>
        {/* The format as the paper it makes. A part the AI leaves blank is a box. */}
        <Paper as="ol" className="space-y-2">
          {template.sections.map(({ title, blank }, i) => (
            <li
              key={i}
              className={
                blank
                  ? `rounded-md border-2 border-dashed px-4 py-3 ${BLANK_BOX[blank]}`
                  : "px-4 py-3"
              }
            >
              <span className="font-semibold">
                {i + 1}. {title}
              </span>
              {blank && (
                <span className="block text-muted-foreground">
                  <Say k={BLANK_NOTES[blank]} />
                </span>
              )}
              {blank === "saved" && (
                <SavedNote
                  missing={missing.filter((label) => fields(template.sections[i]).includes(label))}
                />
              )}
            </li>
          ))}
        </Paper>
        <Link
          href={`/formats/${template.id}`}
          className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}
        >
          <Say k="formats.edit" />
        </Link>
      </section>
    </div>
  );
}

const fields = (section: PromptInput["template"]["sections"][number]) =>
  section.blank === "saved" ? section.fields : [];

function SavedNote({ missing }: { missing: string[] }) {
  return (
    <span className="block text-muted-foreground">
      {missing.length > 0 && (
        <>
          <Say k="fill.notSaved" args={[missing.join(", ")]} />{" "}
        </>
      )}
      <Link href="/settings/details" className="underline underline-offset-4">
        <Say k={missing.length > 0 ? "fill.addInSettings" : "fill.changeInSettings"} />
      </Link>
    </span>
  );
}

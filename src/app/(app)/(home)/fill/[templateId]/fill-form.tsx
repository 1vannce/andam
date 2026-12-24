"use client";

import { PaperPlaneTiltIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { PageTitle } from "@/components/page-title";
import { BLANK_BOX, Paper } from "@/components/paper";
import { Say, SayMessage } from "@/components/say";
import { Button, buttonVariants, WRAPPING } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { draftKey, hasStarted, markUsed, noteOpened, read, store, useStored } from "@/lib/device-store";
import type { AiShare } from "@/db/ai-turns";
import { whyNoDraft } from "@/lib/ai/draft";
import type { NeededHeading } from "@/lib/check-answer";
import type { LanguageChoice } from "@/lib/language";
import { promptPieces, type PromptInput } from "@/lib/prompt";
import type { BlankKind } from "@/lib/template-sections";
import type { SendFile } from "@/lib/send-files";
import type { PlainKey } from "@/lib/text";
import { useDetailName } from "@/lib/use-detail-name";
import { useFullScreen } from "@/lib/use-full-screen";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { ThreeSteps } from "../../../three-steps";
import { AiHelp, PutBack } from "./ai-help";
import { PickFiles } from "./pick-files";
import { PickNotes, usePickedNotes, type NoteChoice } from "./pick-notes";
import { SaveAnswer } from "./save-answer";
import { SendScreen, type FormPart } from "./send-screen";

type Props = {
  userId: string;
  // The language the AI writes in, from Settings.
  language: LanguageChoice;
  template: PromptInput["template"] & { id: string; kind: string };
  // Made from public sources, so the user checks it against the instructor's own.
  starter?: boolean;
  // What to have ready and a task to go by, for a starting format.
  guide?: { ready: string; example: string };
  // What to look for in the answer once it is pasted.
  headings: NeededHeading[];
  spaces: { id: string; name: string }[];
  // Saved details the template needs that have no value yet, by Space ("" for none).
  missingDetails: Record<string, string[]>;
  // Each Space's uploads, by Space.
  files: Record<string, SendFile[]>;
  // The user's own notes, newest first.
  notes: NoteChoice[];
  // A study set the user came from, whose notes and files start ticked.
  set?: { id: string; title: string; spaceId: string | null; notes: NoteChoice[]; files: SendFile[] };
  // The built-in AI and what the user has left today, or null when it is off.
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
  guide,
  headings,
  spaces,
  missingDetails,
  files,
  notes,
  set,
  ai,
}: Props) {
  const detailsKey = draftKey(userId, template.id, "details");
  const spaceKey = draftKey(userId, template.id, "space");
  const answerKey = draftKey(userId, template.id, "answer");
  // Set when the prompt is copied or shared, so the place for the answer is still there after
  // a visit to the chat app.
  const askedKey = draftKey(userId, template.id, "asked");
  // The answer box's text from before a draft took its place, to put back.
  const beforeKey = draftKey(userId, template.id, "answer-before-ai");
  const details = useStored(detailsKey) ?? "";
  const storedSpaceId = useStored(spaceKey);
  // The stored Space may be archived by now, so look it up in the current list.
  const space = spaces.find(({ id }) => id === storedSpaceId);
  const asked = useStored(askedKey);
  const answer = useStored(answerKey);

  const [fileIds, setFileIds] = useState(() => set?.files.map(({ id }) => id) ?? []);
  // What changing the subject unticked, by name.
  const [unticked, setUnticked] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [cleared, setCleared] = useState<string>();
  const [writing, setWriting] = useState(false);
  const detailsField = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const checkButton = useRef<HTMLButtonElement>(null);
  // "What you will send" is over the form, which stays as it is behind it. A phone's Back
  // button closes it too.
  const sendPart = useRef<HTMLDivElement>(null);
  const sending = useFullScreen(`send-${template.id}`, sendPart);
  // It closes to go to one part of the form, not to where it was opened.
  const goingTo = useRef(false);
  const wasSending = useRef(false);
  const id = useId();
  const t = useText();
  const nameOf = useDetailName();

  // For "Used lately" on Formats. Runs again when a page kept in memory is opened again.
  useEffect(() => noteOpened(userId, template.id), [userId, template.id]);

  // The focus goes back to the button that opened it.
  useEffect(() => {
    if (wasSending.current && !sending.on && !goingTo.current) {
      checkButton.current?.focus({ preventScroll: true });
    }
    wasSending.current = sending.on;
    goingTo.current = false;
  }, [sending.on]);

  // A tap on a study set's link that waits for the notes to load.
  const [isForSet, setIsForSet] = useState(false);
  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setCleared(undefined);
      setUnticked([]);
      setIsForSet(false);
    },
    [],
  );

  // The set's own, then notes of the chosen subject, then those with none.
  const ofSet = (id: string) =>
    Boolean(set && [...set.notes, ...set.files].some((one) => one.id === id));
  const others = notes.filter(({ id }) => !ofSet(id));
  const picked = usePickedNotes(
    [
      ...(set?.notes ?? []),
      ...others.filter(({ spaceId }) => space && spaceId === space.id),
      ...others.filter(({ spaceId }) => spaceId === null),
    ],
    set?.notes.map(({ id }) => id),
  );
  const spaceFiles = [
    ...(set?.files ?? []),
    ...((space && files[space.id]) ?? []).filter(({ id }) => !ofSet(id)),
  ];

  // After a tap on a study set's link (src/components/send-set-link.tsx), "What you will send"
  // opens by itself, once. The page needs a task, so one is typed, unless one is not finished.
  // It is not the user's own, so signing out loses nothing.
  const openForSet = useEffectEvent(() => {
    if (!set) return;
    const tapped = draftKey(userId, set.id, "send");
    if (!read(tapped)) return;
    store(tapped, null);
    // All of the set, also what was taken out on an earlier visit.
    setFileIds((ids) => [...new Set([...ids, ...set.files.map(({ id }) => id)])]);
    picked.add(set.notes.map(({ id }) => id));
    // A task that was sent for already goes too, also when its answer is not saved yet. That
    // answer keeps its subject.
    const isDone = details === read(draftKey(userId, template.id, "used"));
    if (!details.trim() || isDone) {
      const task = t("sets.task", set.title, set.notes.length > 0, set.files.length > 0);
      store(detailsKey, task);
      markUsed(userId, template.id, task);
      if (!hasStarted(userId, template.id)) store(spaceKey, spaces.some(({ id }) => id === set.spaceId) ? set.spaceId : null);
    }
    if (!sending.on) setIsForSet(true);
  });
  const openSending = useEffectEvent(() => {
    setIsForSet(false);
    // The form says which note did not load.
    if (!picked.failed && !sending.on) sending.toggle();
  });
  // Once the browser has this page's address. It runs again each time the page is shown.
  useEffect(() => {
    const timer = setTimeout(openForSet);
    return () => clearTimeout(timer);
  }, []);
  // Once the notes have loaded.
  const canOpen = isForSet && !picked.loading;
  useEffect(() => {
    if (!canOpen) return;
    const timer = setTimeout(openSending);
    return () => clearTimeout(timer);
  }, [canOpen]);
  const chosenFiles = spaceFiles.filter(({ id }) => fileIds.includes(id));
  const fileNames = chosenFiles.map(({ title }) => title);
  const pieces = promptPieces({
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
  const noDraft = whyNoDraft(template);
  const missing = missingDetails[space?.id ?? ""] ?? [];

  function change(key: string, value: string) {
    store(key, value || null);
    setError(undefined);
    setCleared(undefined);
    setUnticked([]);
  }

  // A tick on a note or a file makes the messages old news.
  function onTick() {
    setError(undefined);
    setUnticked([]);
  }

  // Another subject has other files and notes, so say which ticks it takes away.
  // Notes with no subject stay.
  function changeSpace(next: string) {
    const gone = picked.notes.filter(
      ({ id, spaceId }) => picked.ids.includes(id) && !ofSet(id) && spaceId !== null && spaceId !== next,
    );
    change(spaceKey, next);
    const files = chosenFiles.filter(({ id }) => !ofSet(id));
    setUnticked([...files, ...gone].map(({ title }) => title));
    setFileIds(fileIds.filter(ofSet));
    picked.drop(gone.map(({ id }) => id));
  }

  // Closes "What you will send" and shows this part of the form.
  function leaveTo(part: FormPart) {
    goingTo.current = true;
    // The browser puts the old scroll position back on this step, so the part comes after it.
    window.addEventListener("popstate", () => requestAnimationFrame(() => show(part)), {
      once: true,
    });
    sending.toggle();
  }

  function show(name: FormPart) {
    const part = form.current?.querySelector<HTMLElement>(`[data-part="${name}"]`);
    if (!part) return;
    const field =
      part.querySelector<HTMLElement>("ul input:checked") ??
      part.querySelector<HTMLElement>("textarea, select, input") ??
      part;
    field.focus({ preventScroll: true });
    part.scrollIntoView({ block: "start" });
  }

  // The task must be typed before the prompt is copied or sent.
  function ready() {
    if (details.trim()) return true;
    setError(t("fill.typeTask"));
    // Emptied in another tab.
    if (sending.on) leaveTo("task");
    else detailsField.current?.focus();
    return false;
  }

  // The text or a file goes out, so there will be an answer to paste.
  function onUse() {
    if (!ready()) return false;
    store(askedKey, "1");
    return true;
  }

  const pickFile = (id: string, on: boolean) => {
    onTick();
    setFileIds((ids) => (on ? [...ids, id] : ids.filter((other) => other !== id)));
  };

  return (
    <>
      <div ref={form} className="space-y-8">
        <div className="space-y-2">
          <PageTitle>{template.name}</PageTitle>
          {starter && (
            <p>
              <Say k="module.starter" />
            </p>
          )}
        </div>

        <ThreeSteps userId={userId} />

        {spaces.length > 0 && (
          <div data-part="subject" className="scroll-mt-4 space-y-2">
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

        <div data-part="task" className="scroll-mt-4 space-y-2">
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
          <div id={`${id}-ready`} className="text-muted-foreground empty:hidden">
            {guide ? (
              <Say k="fill.ready" args={[guide.ready]} />
            ) : (
              // From the parts of a format of the user's own.
              (
                [
                  ["fill.readyResults", results],
                  ["fill.readyFiles", titles("file")],
                ] as const
              ).map(
                ([k, parts]) =>
                  parts.length > 0 && (
                    <p key={k}>
                      <Say k={k} args={[parts.join(", ")]} />
                    </p>
                  ),
              )
            )}
          </div>
          <Textarea
            id={`${id}-details`}
            ref={detailsField}
            value={details}
            onChange={(event) => change(detailsKey, event.target.value)}
            placeholder={guide ? t("fill.example", guide.example) : t("fill.taskExample")}
            aria-describedby={`${id}-ready ${id}-names ${id}-kept`}
            aria-invalid={Boolean(error)}
            className="min-h-40 bg-card"
          />
          <p id={`${id}-names`} className="text-sm text-muted-foreground">
            <Say k="fill.noNames" />
          </p>
          <p id={`${id}-kept`} className="text-sm text-muted-foreground">
            <Say k="fill.kept" />
          </p>
          <ErrorText>{error}</ErrorText>
        </div>

        {picked.notes.length > 0 && (
          <div data-part="notes" className="scroll-mt-4">
            <PickNotes picked={picked} onPick={onTick} />
          </div>
        )}

        {spaceFiles.length > 0 && (
          <div data-part="files" className="scroll-mt-4">
            <PickFiles files={spaceFiles} ids={fileIds} onPick={pickFile} />
          </div>
        )}

        {/* Once the answer can be saved, saving it is the main step. */}
        <Button
          ref={checkButton}
          variant={asked || answer ? "outline" : "default"}
          className="w-full sm:w-auto"
          onClick={() => ready() && sending.toggle()}
          disabled={picked.loading}
        >
          <PaperPlaneTiltIcon aria-hidden data-icon="inline-start" />
          <Say k="check.open" />
        </Button>

        {ai && noDraft && (
          <p className="text-muted-foreground">
            <SayMessage message={noDraft} />
          </p>
        )}
        {ai && !noDraft ? (
          <AiHelp
            userId={userId}
            templateId={template.id}
            spaceId={space?.id ?? null}
            details={details}
            initialShare={ai}
            ready={ready}
            answerKey={answerKey}
            beforeKey={beforeKey}
            onAnswer={() => store(askedKey, "1")}
            onWriting={setWriting}
          />
        ) : (
          <PutBack answerKey={answerKey} beforeKey={beforeKey} />
        )}

        {(asked || answer) && (
          <div data-part="answer" className="scroll-mt-4">
            <SaveAnswer
              titleKey={draftKey(userId, template.id, "title")}
              answerKey={answerKey}
              templateKind={template.kind}
              templateId={template.id}
              results={results}
              headings={headings}
              spaceId={space?.id ?? null}
              writing={writing}
              onSaved={() => {
                store(askedKey, null);
                store(beforeKey, null);
                markUsed(userId, template.id, details);
              }}
            />
          </div>
        )}

        <section
          data-part="parts"
          tabIndex={-1}
          className="scroll-mt-4 space-y-3 outline-none"
        >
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

      {/* Beside the form and not in it: full screen hides what is there when it opens, and a
          part of the form can come later, such as the place for the answer. */}
      {sending.on && (
        <SendScreen
          part={sendPart}
          onBack={sending.toggle}
          onChange={leaveTo}
          pieces={pieces}
          sections={template.sections}
          notSaved={missing.map(nameOf)}
          spaceName={space?.name}
          details={details}
          notes={picked.loaded}
          chosen={chosenFiles}
          filesFrom={
            spaceFiles.length > 0 ? "files" : spaces.length > 0 ? "subject" : undefined
          }
          usesFiles={usesFiles(template, picked.loaded.length > 0)}
          waiting={picked.loading}
          title={t("fill.filesTitle", template.name)}
          onUse={onUse}
          onUntick={(id) => pickFile(id, false)}
        />
      )}
    </>
  );
}

// Whether the format works from what the user attaches: it has parts for the user's own
// photos or results, or its words say to use what is attached. A ticked note can be the
// source for those words, but not for the user's own photos or results.
const usesFiles = ({ sections, rules }: PromptInput["template"], hasNote: boolean) =>
  sections.some(({ blank }) => blank === "file" || blank === "result") ||
  (!hasNote &&
    [...sections.map(({ instructions }) => instructions), ...rules].some((line) =>
      /\battach/i.test(line),
    ));

const fields = (section: PromptInput["template"]["sections"][number]) =>
  section.blank === "saved" ? section.fields : [];

function SavedNote({ missing }: { missing: string[] }) {
  const nameOf = useDetailName();
  return (
    <span className="block text-muted-foreground">
      {missing.length > 0 && (
        <>
          <Say k="fill.notSaved" args={[missing.map(nameOf).join(", ")]} />{" "}
        </>
      )}
      <Link href="/settings/details" className="underline underline-offset-4">
        <Say k={missing.length > 0 ? "fill.addInSettings" : "fill.changeInSettings"} />
      </Link>
    </span>
  );
}

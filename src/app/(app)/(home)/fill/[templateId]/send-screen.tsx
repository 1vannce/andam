"use client";

import {
  CaretLeftIcon,
  CopyIcon,
  FileIcon,
  FilePdfIcon,
  ImageIcon,
  PaperPlaneTiltIcon,
} from "@phosphor-icons/react/ssr";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { ErrorText } from "@/components/error-text";
import { FULL_SCREEN, FULL_SCREEN_BAR } from "@/components/full-screen";
import { Say } from "@/components/say";
import { Button, WRAPPING } from "@/components/ui/button";
import { PAPER_KEY, useStored } from "@/lib/device-store";
import { fitsInPdf, isPhoto } from "@/lib/files";
import { fileName } from "@/lib/paper";
import type { PromptPiece } from "@/lib/prompt";
import { saveToDevice } from "@/lib/save-to-device";
import type { SendFile } from "@/lib/send-files";
import type { BlankKind, TemplateSection } from "@/lib/template-sections";
import type { PlainKey } from "@/lib/text";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { deleteFile } from "../../../files/actions";
import { canShareFiles, MOST_FILES, sortForShare, tooBigToShare } from "./can-share";

// The parts of the form that a Change button goes to, and the place for the answer.
export type FormPart = "subject" | "task" | "notes" | "files" | "parts" | "answer";

const noChange = () => () => {};

// From this many files on, one PDF is offered, since free AI plans can limit uploads.
const MANY_FILES = 4;

// What each kind of part the AI does not write means for the user.
const LEFT: [BlankKind, PlainKey][] = [
  ["result", "check.leftResult"],
  ["file", "check.leftFile"],
  ["saved", "check.leftSaved"],
];

// "What you will send": all that leaves the device, on one screen, before it leaves. With
// a share sheet, the text and the files go to the app the user picks. Without one, the
// text is copied, and the photos and PDFs can be saved as one PDF to attach in the chat.
// Its messages go with it when it closes, so an old one never waits here.
export function SendScreen({
  part,
  onBack,
  onChange,
  pieces,
  sections,
  notSaved,
  spaceName,
  details,
  notes,
  chosen,
  filesFrom,
  usesFiles,
  waiting,
  title,
  onUse,
  onUntick,
}: {
  part: RefObject<HTMLDivElement | null>;
  onBack: () => void;
  // Closes this screen and goes to that part of the form.
  onChange: (part: FormPart) => void;
  // The prompt. Its pieces joined are the text that is shown, copied and shared.
  pieces: PromptPiece[];
  sections: TemplateSection[];
  // Saved details the format needs that have no value yet.
  notSaved: string[];
  spaceName?: string;
  details: string;
  notes: { title: string; text: string }[];
  // The ticked files.
  chosen: SendFile[];
  // Where files are picked: their list, or the subject they come from. None without subjects.
  filesFrom?: FormPart;
  // The format works from the user's own files or results, and no note stands in for them.
  usesFiles: boolean;
  // The prompt is not ready yet, since a ticked note is still loading.
  waiting: boolean;
  // A name for the one PDF.
  title: string;
  // Called before the text or a file goes out. False when the task is not typed. It must
  // not wait, or the share sheet may no longer count as opened by the tap.
  onUse: () => boolean;
  // A file that Google Drive no longer gives is off the list.
  onUntick: (id: string) => void;
}) {
  const prompt = pieces.map(({ text }) => text).join("");
  // Files already loaded, by the IDs they were loaded for.
  const [ready, setReady] = useState<{ ids: string; files: File[] }>();
  const [busy, setBusy] = useState<"share" | "pdf">();
  // What the last copy did. `named`: it says which ticked files it left behind.
  const [copy, setCopy] = useState<{ ok: boolean; named: boolean }>();
  // The share sheet handed over the text. Andam cannot know what the other app kept.
  const [shared, setShared] = useState<{ copied: boolean; files: boolean; left: string[] }>();
  const [pdfNote, setPdfNote] = useState<string>();
  const [note, setNote] = useState<string>();
  const [error, setError] = useState<string>();
  // Drive links whose file Google no longer gives.
  const [gone, setGone] = useState<SendFile[]>([]);
  const [textOpen, setTextOpen] = useState(false);
  const textBox = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  // A share sheet is open. A second one at the same time would fail.
  const sharing = useRef(false);
  const closed = useRef(false);
  const shareable = useSyncExternalStore(noChange, canShareFiles, () => false);
  const paper = useStored(PAPER_KEY) === "short" ? "short" : "a4";
  const id = useId();
  const t = useText();

  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  // Once the prompt changes, the copied text is old, so nothing must say to paste it.
  const [madeWith, setMadeWith] = useState(prompt);
  if (madeWith !== prompt) {
    setMadeWith(prompt);
    setCopy(undefined);
    setShared(undefined);
    setPdfNote(undefined);
  }

  // What happened shows under the buttons, which can be the end of the screen.
  useEffect(() => {
    if (copy?.ok || shared || pdfNote) result.current?.scrollIntoView({ block: "nearest" });
  }, [copy, shared, pdfNote]);

  const { going, over, refused } = sortForShare(chosen);
  const attach = [...refused, ...over];
  const notInPdf = chosen.filter(({ extension }) => !fitsInPdf(extension));
  const inPdf = chosen.length - notInPdf.length;
  const names = (files: SendFile[]) => files.map((file) => file.title).join(", ");
  const words = prompt.split(/\s+/).filter(Boolean).length;
  const written = sections.filter(({ blank }) => !blank).map((section) => section.title);

  function clear() {
    setCopy(undefined);
    setShared(undefined);
    setPdfNote(undefined);
    setNote(undefined);
    setError(undefined);
    setGone([]);
  }

  // Copies the prompt. False when copying is blocked, and then the prompt is open and
  // selected, ready to copy by hand.
  async function copyText(named: boolean) {
    try {
      await navigator.clipboard.writeText(prompt);
      return true;
    } catch {
      // Blocked, or the page is not on https. At once, since a closed box cannot take the
      // focus.
      flushSync(() => {
        setCopy({ ok: false, named });
        setTextOpen(true);
      });
      const box = textBox.current;
      if (box) {
        box.focus();
        getSelection()?.selectAllChildren(box);
      }
      return false;
    }
  }

  async function copyOnly() {
    clear();
    if (onUse() && (await copyText(true))) setCopy({ ok: true, named: true });
  }

  // The questions about the share stay, since they are why it is copied again.
  async function copyAgain() {
    setCopy(undefined);
    if (onUse() && (await copyText(false))) setCopy({ ok: true, named: false });
  }

  // Google's window did not open or was closed. Anything else is a file that did not load.
  function sayWhy(error: unknown, otherwise: string) {
    const problem = (error as { problem?: string }).problem;
    if (problem === "blocked") setNote(t("drive.tapAgain"));
    else setError(problem === "closed" ? t("drive.closed") : otherwise);
  }

  async function share() {
    if (sharing.current) return;
    clear();
    if (!onUse()) return;
    // Some apps leave the text out. Not waited for, so the share sheet still opens within
    // the tap.
    const copying = navigator.clipboard.writeText(prompt).then(
      () => true,
      () => false,
    );
    const ids = going.map((file) => file.id).join();
    const kept = going.length === 0 ? [] : ready?.ids === ids ? ready.files : undefined;
    let files = kept;
    if (!files) {
      setBusy("share");
      try {
        const { loadFiles } = await import("@/lib/send-files");
        const loaded = await loadFiles(going);
        if (loaded.gone.length > 0) return setGone(loaded.gone);
        if (loaded.failed.length > 0) {
          return setError(t("send.notLoaded", loaded.failed.join(", ")));
        }
        files = loaded.files;
        setReady({ ids, files });
      } catch (error) {
        return sayWhy(error, t("send.filesFailed"));
      } finally {
        setBusy(undefined);
      }
    }
    // Back on the form, so a share sheet would come out of nowhere.
    if (closed.current) return;
    if (tooBigToShare(files)) return setError(t("send.tooBig"));
    sharing.current = true;
    try {
      await navigator.share(files.length > 0 ? { text: prompt, files } : { text: prompt });
      const left = attach.map((file) => file.title);
      setShared({ copied: false, files: files.length > 0, left });
      copying.then((copied) => setShared((now) => now && { ...now, copied }));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      // Loading took too long for the browser to count it as the same tap. With files that
      // were ready, the browser has another reason, and one more tap would not help.
      if (!kept && error instanceof DOMException && error.name === "NotAllowedError") {
        return setNote(t("send.tapAgain"));
      }
      setError(t("send.failed"));
    } finally {
      sharing.current = false;
    }
  }

  async function savePdf() {
    clear();
    if (!onUse()) return;
    const copying = copyText(false);
    setBusy("pdf");
    try {
      const { makeOnePdf } = await import("@/lib/send-files");
      const pdf = await makeOnePdf(chosen, paper);
      const copied = await copying;
      // Back on the form, where nothing would say which files the PDF lacks. So no PDF.
      if (closed.current) return;
      if (pdf.pages > 0) {
        saveToDevice(new Blob([pdf.bytes], { type: "application/pdf" }), fileName(title, "pdf"));
      }
      setGone(pdf.gone);
      setPdfNote(
        [
          t(pdf.pages === 0 ? "send.noPdf" : copied ? "send.pdfSavedCopied" : "send.pdfSaved"),
          pdf.pages === 0 && copied && t("send.textCopied"),
          pdf.failed > 0 && t("send.pdfFailed", pdf.failed),
          notInPdf.length > 0 && t("send.attachYourself", names(notInPdf)),
        ]
          .filter(Boolean)
          .join(" "),
      );
    } catch (error) {
      sayWhy(error, t("send.pdfNotMade"));
      if (await copying) setPdfNote(t("send.textCopied"));
    }
    setBusy(undefined);
  }

  const off = busy !== undefined || waiting;
  const change = (to: FormPart) => () => onChange(to);

  return (
    <div ref={part} role="region" aria-labelledby={`${id}-title`} className={FULL_SCREEN}>
      <div className={cn("flex items-center gap-2", FULL_SCREEN_BAR)}>
        {/* First, so it takes the focus when the screen opens (src/lib/use-full-screen.ts). */}
        <Button variant="ghost" className="-ml-3 px-3" onClick={onBack}>
          <CaretLeftIcon aria-hidden />
          <Say k="check.back" />
        </Button>
        <h1 id={`${id}-title`} className="min-w-0 flex-1 text-xl font-bold text-balance max-[20rem]:basis-full">
          <Say k="check.title" />
        </h1>
      </div>

      <div className="space-y-4 pt-2">
        <div>
          <p className="font-semibold">
            <Say k="check.message" args={[Math.max(10, Math.round(words / 10) * 10)]} />
          </p>
          <p className="font-semibold">
            <Say k="check.files" args={[going.length]} />
          </p>
          <p className="text-muted-foreground">
            <Say k="check.marked" />
          </p>
        </div>

        <div className="divide-y divide-border rounded-xl border border-border bg-card px-4">
          <Block name="check.task" onChange={change("task")}>
            {spaceName && (
              <p>
                <Own>{spaceName}</Own>
              </p>
            )}
            {/* All of it is in the full text. */}
            <p className="line-clamp-6 whitespace-pre-wrap">
              <Own>{details.trim()}</Own>
            </p>
          </Block>

          {notes.length > 0 && (
            <Block name="check.notes" onChange={change("notes")}>
              <ul>
                {notes.map(({ title, text }, i) => (
                  <li key={i}>
                    <details>
                      <summary className={SUMMARY}>{title}</summary>
                      <p className="pb-3 whitespace-pre-wrap">
                        <Own>{text.trim()}</Own>
                      </p>
                    </details>
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {written.length > 0 && (
            <Block name="check.aiWrites" onChange={change("parts")}>
              <p>{written.join(", ")}</p>
            </Block>
          )}

          {written.length < sections.length && (
            <Block name="check.left" onChange={change("parts")}>
              <ul className="space-y-2">
                {LEFT.map(([kind, text]) => {
                  const parts = sections.filter(({ blank }) => blank === kind);
                  if (parts.length === 0) return null;
                  return (
                    <li key={kind}>
                      <span className="block">
                        {parts.map((section) => section.title).join(", ")}
                      </span>
                      <span className="block text-muted-foreground">
                        <Say k={text} />
                        {kind === "saved" && notSaved.length > 0 && (
                          <>
                            {" "}
                            <Say k="fill.notSaved" args={[notSaved.join(", ")]} />
                          </>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Block>
          )}

          {going.length > 0 && (
            <Block name="check.filesGo" onChange={change("files")}>
              <FileNames files={going} />
            </Block>
          )}
          {attach.length > 0 && (
            <Block name="check.attach" onChange={change("files")}>
              {refused.length > 0 && (
                <>
                  <FileNames files={refused} />
                  <p className="text-muted-foreground">
                    <Say k={shareable ? "check.attachSome" : "check.attachAll"} />
                  </p>
                </>
              )}
              {over.length > 0 && (
                <>
                  <FileNames files={over} />
                  <p className="text-muted-foreground">
                    <Say k="check.attachOver" args={[MOST_FILES]} />
                  </p>
                </>
              )}
            </Block>
          )}
          {chosen.length === 0 && usesFiles && (
            <Block name="check.noFilesTitle" onChange={filesFrom && change(filesFrom)}>
              <p>
                <Say k="check.noFiles" />
              </p>
            </Block>
          )}

          <div className="py-1">
            <div role="status" className="empty:hidden">
              {copy && !copy.ok && (
                <p className="py-2 font-semibold">
                  <Say k="fill.blocked" />
                </p>
              )}
            </div>
            <details open={textOpen} onToggle={(event) => setTextOpen(event.currentTarget.open)}>
              <summary id={`${id}-text`} className={SUMMARY}>
                <Say k="check.fullText" />
              </summary>
              {/* When it must be copied by hand, one long press takes all of it. */}
              <div
                ref={textBox}
                role="textbox"
                aria-readonly
                aria-multiline
                aria-labelledby={`${id}-text`}
                tabIndex={0}
                className={cn(
                  "mb-3 rounded-lg border border-border bg-background p-3 leading-relaxed wrap-anywhere whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring",
                  copy && !copy.ok && "select-all",
                )}
              >
                {pieces.map(({ text, own }, i) => (own ? <Own key={i}>{text}</Own> : text))}
              </div>
            </details>
          </div>
        </div>

        {chosen.length >= MANY_FILES && inPdf > 1 && (
          <p className="rounded-xl bg-accent p-4 text-accent-foreground">
            <Say k="check.manyFiles" args={[chosen.length]} />
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {shareable && (
            <Button className="w-full sm:w-auto" disabled={off} onClick={share}>
              <PaperPlaneTiltIcon aria-hidden data-icon="inline-start" />
              <Say k={busy === "share" ? "send.getting" : "send.toApp"} />
            </Button>
          )}
          <Button
            variant={shareable ? "outline" : "default"}
            className="max-sm:grow"
            disabled={off}
            onClick={copyOnly}
          >
            <CopyIcon aria-hidden data-icon="inline-start" />
            <Say k="send.copy" />
          </Button>
          {inPdf > 0 && (
            <Button variant="outline" className="max-sm:grow" disabled={off} onClick={savePdf}>
              <FilePdfIcon aria-hidden data-icon="inline-start" />
              <Say k={busy === "pdf" ? "download.making" : "send.onePdf"} />
            </Button>
          )}
        </div>
        {(shareable || (inPdf > 0 && notInPdf.length > 0)) && (
          <p className="text-sm wrap-anywhere text-muted-foreground">
            {shareable && (
              <>
                <Say k="check.alsoCopies" />{" "}
                {/* Seen on Android in December 2026, in the share sheet and in Gemini. */}
                {going.length > 0 && (
                  <>
                    <Say k="check.geminiFiles" />{" "}
                  </>
                )}
                <Say k="check.gemini" />
              </>
            )}
            {inPdf > 0 && notInPdf.length > 0 && (
              <>
                {" "}
                <Say k="check.notInPdf" args={[names(notInPdf)]} />
              </>
            )}
          </p>
        )}

        <div ref={result} className="scroll-mb-8 space-y-3 empty:hidden">
          <ErrorText>{error}</ErrorText>
          {gone.length > 0 && (
            <div className="space-y-3">
              <p role="alert" className="text-destructive">
                <Say k="drive.gone" args={[names(gone)]} />
              </p>
              <ul className="space-y-2">
                {gone.map(({ id, title }) => (
                  <li key={id}>
                    <DriveLinkRemover
                      id={id}
                      title={title}
                      onRemoved={() => {
                        onUntick(id);
                        setGone((list) => list.filter((file) => file.id !== id));
                      }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div role="status" className="space-y-1 wrap-anywhere empty:hidden">
            {shared && (
              <>
                <p className="text-base font-semibold">
                  <Say k={shared.files ? "send.askFiles" : "send.askText"} />
                </p>
                <p className="text-muted-foreground">
                  <Say k="send.askNote" />
                  {shared.copied && (
                    <>
                      {" "}
                      <Say k="send.askCopied" />
                    </>
                  )}
                </p>
                {shared.left.length > 0 && (
                  <p>
                    <Say k="send.attachYourself" args={[shared.left.join(", ")]} />
                  </p>
                )}
              </>
            )}
            {copy?.ok && (
              <p className="text-base font-semibold">
                <Say k="fill.copied" />
              </p>
            )}
            {copy?.named && chosen.length > 0 && (
              <p>
                <Say k="fill.leftFiles" args={[names(chosen)]} />
              </p>
            )}
            {(note || pdfNote) && <p>{[note, pdfNote].filter(Boolean).join(" ")}</p>}
          </div>
          {(shared || copy || pdfNote) && (
            <div className="flex flex-wrap gap-2">
              {shared && (
                <Button variant="outline" className="max-sm:grow" onClick={copyAgain}>
                  <CopyIcon aria-hidden data-icon="inline-start" />
                  <Say k="send.copyAgain" />
                </Button>
              )}
              <Button variant="outline" className="max-sm:grow" onClick={change("answer")}>
                <Say k="check.pasteAnswer" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const SUMMARY =
  "min-h-12 cursor-pointer rounded-lg py-3 font-semibold wrap-anywhere outline-none focus-visible:ring-3 focus-visible:ring-ring";

// What the user wrote, apart from the format's fixed words.
function Own({ children }: { children: string }) {
  return (
    <mark className="rounded-sm bg-accent box-decoration-clone text-accent-foreground">
      {children}
    </mark>
  );
}

function Block({
  name,
  onChange,
  children,
}: {
  name: PlainKey;
  onChange?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="pt-1 pb-3 wrap-anywhere">
      <div className="flex min-h-12 items-center justify-between gap-4">
        <h2 className="font-semibold">
          <Say k={name} />
        </h2>
        {onChange && (
          <Button variant="gray" onClick={onChange}>
            <Say k="check.change" />
            <span className="sr-only">
              {" "}
              <Say k={name} />
            </span>
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}

function FileNames({ files }: { files: SendFile[] }) {
  return (
    <ul>
      {files.map(({ id, title, extension }) => {
        const Icon = isPhoto(extension) ? ImageIcon : FileIcon;
        return (
          <li key={id} className="flex items-center gap-2 py-1">
            <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0">{title}</span>
          </li>
        );
      })}
    </ul>
  );
}

// Takes away the link only. There is nothing left to lose, so it does not ask twice.
function DriveLinkRemover({
  id,
  title,
  onRemoved,
}: {
  id: string;
  title: string;
  onRemoved: () => void;
}) {
  const { pending, error, save } = useSave();
  return (
    <>
      <Button
        variant="outline"
        className={WRAPPING}
        disabled={pending}
        onClick={() => save(() => deleteFile({ id }), { onSaved: onRemoved })}
      >
        <Say k="drive.removeLink" args={[title]} />
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

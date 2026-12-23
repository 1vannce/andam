"use client";

import { FilePdfIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react/ssr";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ErrorText } from "@/components/error-text";
import { FinishStamp } from "@/components/finish-stamp";
import { Say } from "@/components/say";
import { Button, WRAPPING } from "@/components/ui/button";
import { PAPER_KEY, useStored } from "@/lib/device-store";
import { fitsInPdf } from "@/lib/files";
import { fileName } from "@/lib/paper";
import { saveToDevice } from "@/lib/save-to-device";
import type { SendFile } from "@/lib/send-files";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { deleteFile } from "../../../files/actions";

// Phones that can hand files to another app, such as an AI chat app.
const canShareFiles = () =>
  typeof navigator.canShare === "function" && typeof navigator.share === "function";
const noChange = () => () => {};

// The user's own uploads in the chosen Space, to send to the AI with the prompt. With no
// files but some notes ticked, only the prompt goes, since the notes are in it. With
// a share sheet: the prompt and the files go to the app the user picks. Without one:
// the photos and PDFs are saved as one PDF to attach in the chat.
export function SendFiles({
  files,
  chosen,
  onPick,
  hasNotes,
  waiting,
  prompt,
  title,
  onSend,
  onPdf,
}: {
  files: SendFile[];
  // The ticked ones, kept by the page, since they are named in the prompt.
  chosen: SendFile[];
  onPick: (id: string, on: boolean) => void;
  hasNotes: boolean;
  // The prompt is not ready yet, since a ticked note is still loading.
  waiting: boolean;
  prompt: string;
  // A name for the one PDF.
  title: string;
  // Checks the task and starts copying the prompt. False when the task is not typed
  // yet. It must not wait, or the share sheet may no longer count as opened by the tap.
  onSend: () => boolean;
  // Checks the task and copies the prompt, and resolves to whether it was copied.
  // Undefined when the task is not typed yet.
  onPdf: () => Promise<boolean> | undefined;
}) {
  // Files already loaded, by the IDs they were loaded for.
  const [ready, setReady] = useState<{ ids: string; files: File[] }>();
  const [busy, setBusy] = useState<"send" | "pdf">();
  const [note, setNote] = useState<string>();
  // What "Save as one PDF" did, with the prompt it copied.
  const [pdfNote, setPdfNote] = useState<{ text: string; prompt: string }>();
  const [error, setError] = useState<string>();
  // Drive links whose file Google no longer gives.
  const [gone, setGone] = useState<SendFile[]>([]);
  // Counts the sends where every file went, for the "Andam na!" moment. 0 hides it.
  const [finished, setFinished] = useState(0);
  const runs = useRef(0);
  // A share sheet is open. A second one at the same time would fail.
  const sharing = useRef(false);
  const shareable = useSyncExternalStore(noChange, canShareFiles, () => false);
  const paper = useStored(PAPER_KEY) === "short" ? "short" : "a4";
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setNote(undefined);
      setPdfNote(undefined);
      setError(undefined);
      setGone([]);
      setFinished(0);
    },
    [],
  );

  // Once the prompt changes, the copied text is old, so it must not say to paste it.
  if (pdfNote && pdfNote.prompt !== prompt) setPdfNote(undefined);
  const ids = chosen.map(({ id }) => id).join();
  const notInPdf = chosen.filter(({ extension }) => !fitsInPdf(extension));

  function pick(id: string, on: boolean) {
    onPick(id, on);
    setNote(undefined);
    setPdfNote(undefined);
    setError(undefined);
    setGone([]);
    setFinished(0);
  }

  // Google's window did not open or was closed. Anything else is a file that did not load.
  function sayWhy(error: unknown, otherwise: string) {
    const problem = (error as { problem?: string }).problem;
    if (problem === "blocked") setNote(t("drive.tapAgain"));
    else setError(problem === "closed" ? t("drive.closed") : otherwise);
  }

  async function send() {
    if (sharing.current) return;
    setNote(undefined);
    setPdfNote(undefined);
    setError(undefined);
    setGone([]);
    setFinished(0);
    if (!onSend()) return;
    let loaded = chosen.length === 0 ? [] : ready?.ids === ids ? ready.files : undefined;
    if (!loaded) {
      setBusy("send");
      try {
        const { loadFiles } = await import("@/lib/send-files");
        const result = await loadFiles(chosen);
        if (result.gone.length > 0) return setGone(result.gone);
        if (result.failed.length > 0) {
          setError(t("send.notLoaded", result.failed.join(", ")));
          return;
        }
        loaded = result.files;
        setReady({ ids, files: loaded });
      } catch (error) {
        sayWhy(error, t("send.filesFailed"));
        return;
      } finally {
        setBusy(undefined);
      }
    }
    // Apps take only some kinds of files. The rest are attached by hand.
    const sent = loaded.filter((file) => navigator.canShare({ files: [file] }));
    const left = loaded.filter((file) => !sent.includes(file)).map(({ name }) => name);
    const attach = left.length > 0 ? ` ${t("send.attachYourself", left.join(", "))}` : "";
    sharing.current = true;
    try {
      await navigator.share(sent.length > 0 ? { text: prompt, files: sent } : { text: prompt });
      // Everything went: the task is typed and every picked file is in the app.
      if (sent.length > 0 && left.length === 0) {
        setFinished(++runs.current);
        return;
      }
      setNote(
        sent.length > 0 || chosen.length === 0
          ? `${t("send.sent")}${attach}`
          : `${t("send.onlyPrompt")}${attach}`,
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      // Loading took too long for the browser to count it as the same tap.
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setNote(t("send.tapAgain"));
        return;
      }
      setError(t("send.failed"));
    } finally {
      sharing.current = false;
    }
  }

  async function savePdf() {
    setNote(undefined);
    setPdfNote(undefined);
    setError(undefined);
    setGone([]);
    setFinished(0);
    const copying = onPdf();
    if (!copying) return;
    setBusy("pdf");
    try {
      const { makeOnePdf } = await import("@/lib/send-files");
      const pdf = await makeOnePdf(chosen, paper);
      if (pdf.pages > 0) {
        saveToDevice(new Blob([pdf.bytes], { type: "application/pdf" }), fileName(title, "pdf"));
      }
      const copied = await copying;
      setGone(pdf.gone);
      const text = [
        t(pdf.pages === 0 ? "send.noPdf" : copied ? "send.pdfSavedCopied" : "send.pdfSaved"),
        pdf.pages === 0 && copied && t("send.textCopied"),
        pdf.failed > 0 && t("send.pdfFailed", pdf.failed),
        notInPdf.length > 0 &&
          t("send.attachYourself", notInPdf.map((file) => file.title).join(", ")),
      ]
        .filter(Boolean)
        .join(" ");
      setPdfNote({ text, prompt });
    } catch (error) {
      sayWhy(error, t("send.pdfNotMade"));
      if (await copying) setPdfNote({ text: t("send.textCopied"), prompt });
    }
    setBusy(undefined);
  }

  if (files.length === 0 && !(hasNotes && shareable)) return null;
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className={cn("font-semibold", files.length === 0 && "sr-only")}>
        <Say k={files.length === 0 ? "send.toApp" : "send.title"} />
      </legend>
      {files.length > 0 && (
        <p className="text-sm text-muted-foreground">
          <Say k="send.fromSpace" />
        </p>
      )}
      <ul className="space-y-1 empty:hidden">
        {files.map(({ id, title }) => (
          <li key={id}>
            <label className="flex min-h-12 min-w-0 items-center gap-3 wrap-anywhere">
              <input
                type="checkbox"
                checked={chosen.some((file) => file.id === id)}
                onChange={(event) => pick(id, event.target.checked)}
                className="size-5 shrink-0 accent-primary"
              />
              {title}
            </label>
          </li>
        ))}
      </ul>
      {(chosen.length > 0 || hasNotes) && (
        <div className="flex flex-wrap gap-2">
          {shareable && (
            <Button
              variant="outline"
              className="max-sm:w-full"
              disabled={busy !== undefined || waiting}
              onClick={send}
            >
              <PaperPlaneTiltIcon aria-hidden data-icon="inline-start" />
              <Say k={busy === "send" ? "send.getting" : "send.toApp"} />
            </Button>
          )}
          {chosen.length > notInPdf.length && (
            <Button
              variant="outline"
              className="max-sm:w-full"
              disabled={busy !== undefined || waiting}
              onClick={savePdf}
            >
              <FilePdfIcon aria-hidden data-icon="inline-start" />
              <Say k={busy === "pdf" ? "download.making" : "send.onePdf"} />
            </Button>
          )}
        </div>
      )}
      <FinishStamp run={finished}>{finished > 0 && <Say k="finish.sent" />}</FinishStamp>
      <ErrorText>{error}</ErrorText>
      {gone.length > 0 && (
        <div className="space-y-3">
          <p role="alert" className="text-destructive">
            <Say k="drive.gone" args={[gone.map(({ title }) => title).join(", ")]} />
          </p>
          <ul className="space-y-2">
            {gone.map(({ id, title }) => (
              <li key={id}>
                <DriveLinkRemover
                  id={id}
                  title={title}
                  onRemoved={() => {
                    onPick(id, false);
                    setGone((list) => list.filter((file) => file.id !== id));
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p role="status" className="text-muted-foreground empty:hidden">
        {[note, pdfNote?.text].filter(Boolean).join(" ")}
      </p>
    </fieldset>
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

"use client";

import { FilePdfIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react/ssr";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ErrorText } from "@/components/error-text";
import { FinishStamp } from "@/components/finish-stamp";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { PAPER_KEY, useStored } from "@/lib/device-store";
import { fitsInPdf } from "@/lib/files";
import { fileName } from "@/lib/paper";
import { saveToDevice } from "@/lib/save-to-device";
import type { SendFile } from "@/lib/send-files";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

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
  hasNotes,
  waiting,
  prompt,
  title,
  onSend,
}: {
  files: SendFile[];
  hasNotes: boolean;
  // The prompt is not ready yet, since a ticked note is still loading.
  waiting: boolean;
  prompt: string;
  // A name for the one PDF.
  title: string;
  // Checks the task and starts copying the prompt. False when the task is not typed
  // yet. It must not wait, or the share sheet may no longer count as opened by the tap.
  onSend: () => boolean;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  // Files already loaded, by the IDs they were loaded for.
  const [ready, setReady] = useState<{ ids: string; files: File[] }>();
  const [busy, setBusy] = useState<"send" | "pdf">();
  const [note, setNote] = useState<string>();
  const [error, setError] = useState<string>();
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
      setError(undefined);
      setFinished(0);
    },
    [],
  );

  const chosen = files.filter(({ id }) => picked.includes(id));
  const ids = chosen.map(({ id }) => id).join();
  const notInPdf = chosen.filter(({ extension }) => !fitsInPdf(extension));

  function pick(id: string, on: boolean) {
    setPicked(on ? [...picked, id] : picked.filter((other) => other !== id));
    setNote(undefined);
    setError(undefined);
    setFinished(0);
  }

  async function send() {
    if (sharing.current) return;
    setNote(undefined);
    setError(undefined);
    setFinished(0);
    if (!onSend()) return;
    let loaded = chosen.length === 0 ? [] : ready?.ids === ids ? ready.files : undefined;
    if (!loaded) {
      setBusy("send");
      try {
        const { loadFiles } = await import("@/lib/send-files");
        const result = await loadFiles(chosen);
        if (result.failed.length > 0) {
          setError(t("send.notLoaded", result.failed.join(", ")));
          return;
        }
        loaded = result.files;
        setReady({ ids, files: loaded });
      } catch {
        setError(t("send.filesFailed"));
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
    setError(undefined);
    setFinished(0);
    setBusy("pdf");
    try {
      const { makeOnePdf } = await import("@/lib/send-files");
      const pdf = await makeOnePdf(chosen, paper);
      if (pdf.pages > 0) {
        saveToDevice(new Blob([pdf.bytes], { type: "application/pdf" }), fileName(title, "pdf"));
      }
      setNote(
        [
          t(pdf.pages > 0 ? "send.pdfSaved" : "send.noPdf"),
          pdf.failed > 0 && t("send.pdfFailed", pdf.failed),
          notInPdf.length > 0 &&
            t("send.attachYourself", notInPdf.map((file) => file.title).join(", ")),
        ]
          .filter(Boolean)
          .join(" "),
      );
    } catch {
      setError(t("send.pdfNotMade"));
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
            <label className="flex min-h-12 items-center gap-3 break-all">
              <input
                type="checkbox"
                checked={picked.includes(id)}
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
      <p role="status" className="text-muted-foreground empty:hidden">
        {note}
      </p>
    </fieldset>
  );
}

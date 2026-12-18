"use client";

import { FileDownIcon, SendIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { PAPER_KEY, useStored } from "@/lib/device-store";
import { fitsInPdf } from "@/lib/files";
import { fileName } from "@/lib/paper";
import { saveToDevice } from "@/lib/save-to-device";
import type { SendFile } from "@/lib/send-files";

// Phones that can hand files to another app, such as an AI chat app.
const canShareFiles = () =>
  typeof navigator.canShare === "function" && typeof navigator.share === "function";
const noChange = () => () => {};

// The user's own uploads in the chosen Space, to send to the AI with the prompt. With
// a share sheet: the prompt and the files go to the app the user picks. Without one:
// the photos and PDFs are saved as one PDF to attach in the chat.
export function SendFiles({
  files,
  prompt,
  title,
  onSend,
}: {
  files: SendFile[];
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
  // A share sheet is open. A second one at the same time would fail.
  const sharing = useRef(false);
  const shareable = useSyncExternalStore(noChange, canShareFiles, () => false);
  const paper = useStored(PAPER_KEY) === "short" ? "short" : "a4";

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setNote(undefined);
      setError(undefined);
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
  }

  async function send() {
    if (sharing.current) return;
    setNote(undefined);
    setError(undefined);
    if (!onSend()) return;
    let loaded = ready?.ids === ids ? ready.files : undefined;
    if (!loaded) {
      setBusy("send");
      try {
        const { loadFiles } = await import("@/lib/send-files");
        const result = await loadFiles(chosen);
        if (result.failed.length > 0) {
          setError(
            `These did not load: ${result.failed.join(", ")}. Check your connection and try again.`,
          );
          return;
        }
        loaded = result.files;
        setReady({ ids, files: loaded });
      } catch {
        setError("Your files did not load. Check your connection and try again.");
        return;
      } finally {
        setBusy(undefined);
      }
    }
    // Apps take only some kinds of files. The rest are attached by hand.
    const sent = loaded.filter((file) => navigator.canShare({ files: [file] }));
    const left = loaded.filter((file) => !sent.includes(file)).map(({ name }) => name);
    const attach = left.length > 0 ? ` Attach these in the chat yourself: ${left.join(", ")}.` : "";
    sharing.current = true;
    try {
      await navigator.share(sent.length > 0 ? { text: prompt, files: sent } : { text: prompt });
      setNote(
        sent.length > 0
          ? `Sent. The prompt is copied too, so paste it if the app left it out.${attach}`
          : `Only the prompt was sent, since this phone cannot share these files.${attach}`,
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      // Loading took too long for the browser to count it as the same tap.
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setNote("Your files are ready. Tap Send to AI app once more.");
        return;
      }
      setError("Sending did not work. Copy the prompt and attach your files in the chat.");
    } finally {
      sharing.current = false;
    }
  }

  async function savePdf() {
    setNote(undefined);
    setError(undefined);
    setBusy("pdf");
    try {
      const { makeOnePdf } = await import("@/lib/send-files");
      const pdf = await makeOnePdf(chosen, paper);
      if (pdf.pages > 0) {
        saveToDevice(new Blob([pdf.bytes], { type: "application/pdf" }), fileName(title, "pdf"));
      }
      setNote(
        [
          pdf.pages > 0 ? "Saved. Attach the PDF in your AI chat." : "No PDF was saved.",
          pdf.failed > 0 &&
            `${pdf.failed === 1 ? "1 file" : `${pdf.failed} files`} did not load or could not be read, so ${pdf.failed === 1 ? "it is" : "they are"} not in it.`,
          notInPdf.length > 0 &&
            `Attach these in the chat yourself: ${notInPdf.map((file) => file.title).join(", ")}.`,
        ]
          .filter(Boolean)
          .join(" "),
      );
    } catch {
      setError("The PDF was not made. Check your connection and try again.");
    }
    setBusy(undefined);
  }

  if (files.length === 0) return null;
  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Files to send (optional)</legend>
      <p className="text-sm text-muted-foreground">From this Space. Add more on its page.</p>
      <ul className="space-y-1">
        {files.map(({ id, title }) => (
          <li key={id}>
            <label className="flex min-h-11 items-center gap-3 break-all">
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
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {shareable && (
            <Button className="max-sm:w-full" disabled={busy !== undefined} onClick={send}>
              <SendIcon aria-hidden data-icon="inline-start" />
              {busy === "send" ? "Getting files ready..." : "Send to AI app"}
            </Button>
          )}
          {chosen.length > notInPdf.length && (
            <Button
              variant="outline"
              className="max-sm:w-full"
              disabled={busy !== undefined}
              onClick={savePdf}
            >
              <FileDownIcon aria-hidden data-icon="inline-start" />
              {busy === "pdf" ? "Making..." : "Save as one PDF"}
            </Button>
          )}
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <p role="status" className="text-muted-foreground empty:hidden">
        {note}
      </p>
    </fieldset>
  );
}

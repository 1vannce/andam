"use client";

import { DownloadIcon } from "lucide-react";
import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PAPER_KEY, store, useStored } from "@/lib/device-store";
import { PAPERS, fileName, type Paper } from "@/lib/paper";

const KINDS = { word: "Word", pdf: "PDF" } as const;
type Kind = keyof typeof KINDS;

// The files are made here in the browser. The libraries load on the first download.
export function Download({
  title,
  text,
  templateKind,
}: {
  title: string;
  text: string;
  templateKind?: string;
}) {
  const paper: Paper = useStored(PAPER_KEY) === "short" ? "short" : "a4";
  const [making, setMaking] = useState<Kind>();
  const [error, setError] = useState<string>();
  const [missing, setMissing] = useState<string[]>([]);
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setMissing([]);
    },
    [],
  );

  async function download(kind: Kind) {
    setMaking(kind);
    setError(undefined);
    setMissing([]);
    try {
      const { readDocument } = await import("@/lib/document");
      const blocks = readDocument(text, templateKind);
      if (kind === "word") {
        const { toWord } = await import("@/lib/export-word");
        saveToDevice(await toWord(blocks, paper), fileName(title, "docx"));
      } else {
        const { toPdf } = await import("@/lib/export-pdf");
        const pdf = await toPdf(blocks, paper, loadFont);
        const file = new Blob([pdf.bytes], { type: "application/pdf" });
        saveToDevice(file, fileName(title, "pdf"));
        setMissing(pdf.missing);
      }
    } catch {
      setError(
        "The file was not made. Check your connection and try again. If it keeps happening, reload the page.",
      );
    }
    setMaking(undefined);
  }

  return (
    <section aria-label="Download" className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-2 max-sm:w-full">
          <label htmlFor={`${id}-paper`} className="block font-medium">
            Paper
          </label>
          <NativeSelect
            id={`${id}-paper`}
            className="w-full rounded-lg bg-card sm:w-52"
            value={paper}
            onChange={(event) => store(PAPER_KEY, event.target.value)}
          >
            {Object.entries(PAPERS).map(([size, name]) => (
              <NativeSelectOption key={size} value={size}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {(Object.keys(KINDS) as Kind[]).map((kind) => (
          <Button
            key={kind}
            className="max-sm:flex-1"
            disabled={making !== undefined}
            aria-label={`Download ${KINDS[kind]} file`}
            onClick={() => download(kind)}
          >
            <DownloadIcon aria-hidden data-icon="inline-start" />
            {making === kind ? "Making..." : KINDS[kind]}
          </Button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <p role="status" className="text-muted-foreground empty:hidden">
        {missing.length > 0 &&
          `The PDF cannot show ${missing.slice(0, 10).join(" ")} and has a box there. Use the Word file for those.`}
      </p>
    </section>
  );
}

async function loadFont(file: string): Promise<ArrayBuffer> {
  const response = await fetch(`/fonts/${file}`);
  // After the session ends, this answers with the sign-in page instead.
  if (!response.ok || response.redirected) throw new Error("The font did not load.");
  return response.arrayBuffer();
}

function saveToDevice(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Not at once, since some phones read the file a little later.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

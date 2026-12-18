"use client";

import { DownloadIcon } from "lucide-react";
import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PAPER_KEY, store, useStored } from "@/lib/device-store";
import { PAPERS, fileName, type Paper } from "@/lib/paper";
import type { PhotoPart } from "@/lib/photos";
import type { SavedParts } from "@/lib/saved-details";
import type { WorkPhoto } from "@/lib/work";

const KINDS = { word: "Word", pdf: "PDF" } as const;
type Kind = keyof typeof KINDS;

// The files are made here in the browser. The libraries load on the first download.
export function Download({
  title,
  text,
  templateKind,
  parts,
  photos,
  saved,
}: {
  title: string;
  text: string;
  templateKind?: string;
  parts: PhotoPart[];
  photos: WorkPhoto[];
  saved: SavedParts;
}) {
  const paper: Paper = useStored(PAPER_KEY) === "short" ? "short" : "a4";
  const [making, setMaking] = useState<Kind>();
  const [error, setError] = useState<string>();
  const [missing, setMissing] = useState<string[]>([]);
  const [photosFailed, setPhotosFailed] = useState(0);
  const id = useId();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setMissing([]);
      setPhotosFailed(0);
    },
    [],
  );

  async function download(kind: Kind) {
    setMaking(kind);
    setError(undefined);
    setMissing([]);
    setPhotosFailed(0);
    try {
      const [{ readDocument }, { placePhotos }, { withSavedParts }] = await Promise.all([
        import("@/lib/document"),
        import("@/lib/photos"),
        import("@/lib/saved-details"),
      ]);
      const blocks = withSavedParts(
        placePhotos(readDocument(text, templateKind), parts, photos),
        saved,
      );
      const { images, failed } =
        photos.length > 0
          ? await (await import("@/lib/photo-image")).loadPhotos(photos.map((p) => p.fileId))
          : { images: new Map(), failed: 0 };
      setPhotosFailed(failed);
      if (kind === "word") {
        const { toWord } = await import("@/lib/export-word");
        saveToDevice(await toWord(blocks, paper, images), fileName(title, "docx"));
      } else {
        const { toPdf } = await import("@/lib/export-pdf");
        const pdf = await toPdf(blocks, paper, loadFont, images);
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
        {missing.length > 0 && photosFailed > 0 && " "}
        {photosFailed > 0 &&
          `${photosFailed === 1 ? "1 photo" : `${photosFailed} photos`} did not load and ${photosFailed === 1 ? "has" : "have"} a yellow mark in the file. Check your connection and download again.`}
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

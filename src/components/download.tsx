"use client";

import { FileDocIcon, FilePdfIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { FinishStamp } from "@/components/finish-stamp";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PAPER_KEY, store, useStored } from "@/lib/device-store";
import { PAPERS, fileName, type Paper } from "@/lib/paper";
import type { PhotoPart } from "@/lib/photos";
import type { Formulas } from "@/lib/formulas";
import type { SavedParts } from "@/lib/saved-details";
import { saveToDevice } from "@/lib/save-to-device";
import { useText } from "@/lib/use-text";
import type { WorkPhoto } from "@/lib/work";

const KINDS = { word: "Word", pdf: "PDF" } as const;
const ICONS = { word: FileDocIcon, pdf: FilePdfIcon };
type Kind = keyof typeof KINDS;

// One saved work in a file: its text, where its photos go and its saved parts.
// `templateKind` is set when the text has the AI's own lab worksheet header to lay out.
export type DownloadPiece = {
  text: string;
  templateKind?: string;
  parts: PhotoPart[];
  photos: WorkPhoto[];
  saved: SavedParts;
};

// The files are made here in the browser. The libraries load on the first download.
// Several pieces go in one file, in order, with a line between them and no words added.
export function Download({
  title,
  pieces,
  formulas,
}: {
  title: string;
  pieces: DownloadPiece[];
  formulas: Formulas;
}) {
  const paper: Paper = useStored(PAPER_KEY) === "short" ? "short" : "a4";
  const [making, setMaking] = useState<Kind>();
  const [error, setError] = useState<string>();
  const [missing, setMissing] = useState<string[]>([]);
  const [photosFailed, setPhotosFailed] = useState(0);
  // The last file made whole, for the "Andam na!" moment.
  const [finished, setFinished] = useState<{ run: number; kind: Kind }>();
  const runs = useRef(0);
  const id = useId();
  const t = useText();

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(
    () => () => {
      setError(undefined);
      setMissing([]);
      setPhotosFailed(0);
      setFinished(undefined);
    },
    [],
  );

  async function download(kind: Kind) {
    setMaking(kind);
    setError(undefined);
    setMissing([]);
    setPhotosFailed(0);
    setFinished(undefined);
    try {
      const [{ readDocument }, { placePhotos }, { withSavedParts }] = await Promise.all([
        import("@/lib/document"),
        import("@/lib/photos"),
        import("@/lib/saved-details"),
      ]);
      const blocks = pieces.flatMap(({ text, templateKind, parts, photos, saved }, i) => [
        ...(i > 0 ? [{ type: "rule" as const }] : []),
        ...withSavedParts(placePhotos(readDocument(text, templateKind), parts, photos), saved),
      ]);
      const photoIds = [...new Set(pieces.flatMap(({ photos }) => photos.map((p) => p.fileId)))];
      const { images, failed } =
        photoIds.length > 0
          ? await (await import("@/lib/photo-image")).loadPhotos(photoIds)
          : { images: new Map(), failed: 0 };
      setPhotosFailed(failed);
      if (kind === "word") {
        const [{ toWord }, { formulaPictures }] = await Promise.all([
          import("@/lib/export-word"),
          import("@/lib/formula-image"),
        ]);
        const pictures = await formulaPictures(formulas);
        saveToDevice(await toWord(blocks, paper, images, pictures), fileName(title, "docx"));
        if (failed === 0) setFinished({ run: ++runs.current, kind });
      } else {
        const { toPdf } = await import("@/lib/export-pdf");
        const pdf = await toPdf(blocks, paper, loadFont, images, formulas);
        const file = new Blob([pdf.bytes], { type: "application/pdf" });
        saveToDevice(file, fileName(title, "pdf"));
        setMissing(pdf.missing);
        // A file with a gap is not finished: the line below says what is missing.
        if (failed === 0 && pdf.missing.length === 0) setFinished({ run: ++runs.current, kind });
      }
    } catch {
      setError(t("download.failed"));
    }
    setMaking(undefined);
  }

  return (
    <section aria-label={t("download.label")} className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-2 max-sm:w-full">
          <label htmlFor={`${id}-paper`} className="block font-semibold">
            <Say k="download.paper" />
          </label>
          <NativeSelect
            id={`${id}-paper`}
            className="w-full rounded-lg bg-card sm:w-52"
            value={paper}
            onChange={(event) => store(PAPER_KEY, event.target.value)}
          >
            {(Object.keys(PAPERS) as Paper[]).map((size) => (
              <NativeSelectOption key={size} value={size}>
                {t(`paper.${size}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {(Object.keys(KINDS) as Kind[]).map((kind) => {
          const Icon = ICONS[kind];
          return (
            <Button
              key={kind}
              // One main button: PDF is what gets handed in.
              variant={kind === "pdf" ? "default" : "outline"}
              className="max-sm:flex-1"
              disabled={making !== undefined}
              aria-label={t("download.kind", KINDS[kind])}
              onClick={() => download(kind)}
            >
              <Icon aria-hidden data-icon="inline-start" />
              {making === kind ? <Say k="download.making" /> : KINDS[kind]}
            </Button>
          );
        })}
      </div>
      <FinishStamp run={finished?.run ?? 0}>
        {finished && <Say k="finish.download" args={[title, KINDS[finished.kind]]} />}
      </FinishStamp>
      <ErrorText>{error}</ErrorText>
      <p role="status" className="text-muted-foreground empty:hidden">
        {missing.length > 0 && (
          <Say k="download.missing" args={[missing.slice(0, 10).join(" ")]} />
        )}
        {missing.length > 0 && photosFailed > 0 && " "}
        {photosFailed > 0 && <Say k="download.photosFailed" args={[photosFailed]} />}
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

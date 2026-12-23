import { askForAccount } from "./drive-pass";
import { PDFDocument } from "pdf-lib";
import { FILE_TYPES, downloadName, fitsInPdf, isPhoto, type Extension } from "./files";
import { PAPER_SIZES, type Paper } from "./paper";
import { asJpeg, loadPhotos } from "./photo-image";
import { fitPhoto, type PhotoImage } from "./photos";

// The user's own uploads, sent to an AI chat with the prompt. Loaded only when the user
// sends or saves them, and runs in the browser. The uploads themselves never change.

// The browser gets the file's type, never its place in Storage.
export type SendFile = {
  id: string;
  title: string;
  extension: Extension | null;
  // Set for a file in the user's Google Drive: where it is, and its type there.
  drive?: { id: string; type: string };
};

async function fetchFile({ id, drive }: SendFile): Promise<Blob> {
  // Straight from Google to this browser, never through Andam.
  if (drive) return (await import("./drive")).loadDriveFile(drive);
  const response = await fetch(`/files/${id}`);
  // The file comes from Storage. After the session ends, this is Andam's sign-in
  // page instead, which must not be sent as the file.
  if (!response.ok || new URL(response.url).origin === location.origin) {
    throw new Error("Not loaded.");
  }
  return response.blob();
}

// Google's window did not finish, so no Drive file can load. The caller says why.
const stopsAll = (error: unknown) =>
  ["closed", "blocked"].includes((error as { problem?: string }).problem ?? "");
const isGone = (error: unknown) => (error as { problem?: string }).problem === "gone";

// Each file, or why there is none, in the order given.
async function loadEach(files: SendFile[]): Promise<(File | "failed" | "gone")[]> {
  const results: (File | "failed" | "gone")[] = [];
  // One at a time, so a phone does not fetch many big files at once.
  for (const sendFile of files) {
    const { title, extension } = sendFile;
    try {
      const blob = await fetchFile(sendFile);
      const type = extension ? FILE_TYPES[extension] : "application/octet-stream";
      const name = extension ? downloadName(title, `.${extension}`) : title;
      results.push(new File([blob], name, { type }));
    } catch (error) {
      if (stopsAll(error)) throw error;
      results.push(isGone(error) ? "gone" : "failed");
    }
  }
  // Only now, since a new window in the middle would need another tap.
  if (results.includes("gone")) askForAccount();
  return results;
}

// Each file as it was uploaded, ready for the share sheet. A file that does not load is
// named in `failed`, and one that Google Drive no longer gives is in `gone`.
export async function loadFiles(files: SendFile[]) {
  const results = await loadEach(files);
  return {
    files: results.filter((result) => result instanceof File),
    failed: files.filter((_, n) => results[n] === "failed").map(({ title }) => title),
    gone: files.filter((_, n) => results[n] === "gone"),
  };
}

export type PdfPart = { photo: PhotoImage } | { pdf: Uint8Array };

// Space around a photo on its page, in points.
const MARGIN = 36;

// One PDF of the user's photos and PDFs, in the order given: a photo on a page of its
// own, as big as the page allows and never bigger than the photo, and every page of a
// PDF as it is. A part that cannot be read, such as a PDF with a password, is counted
// in `failed`, and the rest still go in.
export async function mergeToPdf(parts: PdfPart[], paper: Paper) {
  const merged = await PDFDocument.create();
  const [width, height] = PAPER_SIZES[paper];
  let failed = 0;
  for (const part of parts) {
    try {
      if ("photo" in part) {
        const image = await merged.embedJpg(part.photo.bytes);
        const size = fitPhoto(part.photo, width - 2 * MARGIN, height - 2 * MARGIN);
        merged.addPage([width, height]).drawImage(image, {
          x: (width - size.width) / 2,
          y: (height - size.height) / 2,
          ...size,
        });
      } else {
        const source = await PDFDocument.load(part.pdf);
        for (const page of await merged.copyPages(source, source.getPageIndices())) {
          merged.addPage(page);
        }
      }
    } catch {
      failed += 1;
    }
  }
  // Counted before saving, since pdf-lib adds a blank page to a PDF with none.
  const pages = merged.getPageCount();
  return { bytes: new Uint8Array(await merged.save()), pages, failed };
}

// Loads the chosen photos and PDFs and joins them into one PDF. Files that cannot go in
// one are left out. `failed` counts the ones that did not load or could not be read,
// and `pages` is 0 when nothing went in.
export async function makeOnePdf(files: SendFile[], paper: Paper) {
  const parts: PdfPart[] = [];
  let failed = 0;
  const gone: SendFile[] = [];
  const fitting = files.filter(({ extension }) => fitsInPdf(extension));
  // All Drive files first, in one go: see `loadEach` about Google's window.
  const fromDrive = fitting.filter(({ drive }) => drive);
  const driveResults = await loadEach(fromDrive);
  for (const file of fitting) {
    if (file.drive) {
      const loaded = driveResults[fromDrive.indexOf(file)];
      if (loaded === "gone") {
        gone.push(file);
        continue;
      }
      const part =
        loaded === "failed"
          ? undefined
          : isPhoto(file.extension)
            ? await asJpeg(loaded).then((photo) => ({ photo }), () => undefined)
            : { pdf: new Uint8Array(await loaded.arrayBuffer()) };
      if (part) parts.push(part);
      else failed += 1;
      continue;
    }
    if (isPhoto(file.extension)) {
      const photo = (await loadPhotos([file.id])).images.get(file.id);
      if (photo) parts.push({ photo });
      else failed += 1;
      continue;
    }
    const [pdf] = (await loadFiles([file])).files;
    if (pdf) parts.push({ pdf: new Uint8Array(await pdf.arrayBuffer()) });
    else failed += 1;
  }
  const merged = await mergeToPdf(parts, paper);
  return { ...merged, failed: failed + merged.failed, gone };
}

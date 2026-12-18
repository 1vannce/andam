import { PDFDocument } from "pdf-lib";
import { FILE_TYPES, downloadName, extensionOf, fitsInPdf, isPhoto } from "./files";
import { PAPER_SIZES, type Paper } from "./paper";
import { loadPhotos } from "./photo-image";
import { fitPhoto, type PhotoImage } from "./photos";

// The user's own uploads, sent to an AI chat with the prompt. Loaded only when the user
// sends or saves them, and runs in the browser. The uploads themselves never change.

export type SendFile = { id: string; title: string; filePath: string };

// Each file as it was uploaded, ready for the share sheet. A file that does not load is
// named in `failed`.
export async function loadFiles(files: SendFile[]) {
  const loaded: File[] = [];
  const failed: string[] = [];
  // One at a time, so a phone does not fetch many big files at once.
  for (const { id, title, filePath } of files) {
    try {
      const response = await fetch(`/files/${id}`);
      // The file comes from Storage. After the session ends, this is Andam's sign-in
      // page instead, which must not be sent as the file.
      if (!response.ok || new URL(response.url).origin === location.origin) {
        throw new Error("Not loaded.");
      }
      const extension = extensionOf(filePath);
      const type = extension ? FILE_TYPES[extension] : "application/octet-stream";
      loaded.push(new File([await response.blob()], downloadName(title, filePath), { type }));
    } catch {
      failed.push(title);
    }
  }
  return { files: loaded, failed };
}

export type PdfPart = { photo: PhotoImage } | { pdf: Uint8Array };

// Space around a photo on its page, in points.
const MARGIN = 36;

// One PDF of the user's photos and PDFs, in the order given: a photo on a page of its
// own, as big as the page allows and never bigger than the photo, and every page of a
// PDF as it is. A PDF that cannot be read, such as one with a password, is counted.
export async function mergeToPdf(parts: PdfPart[], paper: Paper) {
  const merged = await PDFDocument.create();
  const [width, height] = PAPER_SIZES[paper];
  let failed = 0;
  for (const part of parts) {
    if ("photo" in part) {
      const image = await merged.embedJpg(part.photo.bytes);
      const size = fitPhoto(part.photo, width - 2 * MARGIN, height - 2 * MARGIN);
      merged.addPage([width, height]).drawImage(image, {
        x: (width - size.width) / 2,
        y: (height - size.height) / 2,
        ...size,
      });
      continue;
    }
    try {
      const source = await PDFDocument.load(part.pdf);
      for (const page of await merged.copyPages(source, source.getPageIndices())) {
        merged.addPage(page);
      }
    } catch {
      failed += 1;
    }
  }
  return { bytes: new Uint8Array(await merged.save()), failed };
}

// Loads the chosen photos and PDFs and joins them into one PDF. Files that cannot go in
// one are left out. `failed` counts the ones that did not load or could not be read.
export async function makeOnePdf(files: SendFile[], paper: Paper) {
  const parts: PdfPart[] = [];
  let failed = 0;
  for (const { id, filePath } of files.filter(({ filePath }) => fitsInPdf(filePath))) {
    if (isPhoto(filePath)) {
      const { images } = await loadPhotos([id]);
      const photo = images.get(id);
      if (photo) parts.push({ photo });
      else failed += 1;
      continue;
    }
    const { files: [pdf] } = await loadFiles([{ id, title: id, filePath }]);
    if (pdf) parts.push({ pdf: new Uint8Array(await pdf.arrayBuffer()) });
    else failed += 1;
  }
  const merged = await mergeToPdf(parts, paper);
  return { bytes: merged.bytes, failed: failed + merged.failed, placed: parts.length };
}

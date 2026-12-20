import type { Piece } from "./page-lines";

// Reads the text of a PDF, or of photos of a page, in the browser, so the file never
// leaves the device.

// A study load from a school portal is a small PDF. A long scan is still read, up to this.
const MAX_PDF = 10 * 1024 * 1024;
const MAX_PHOTO = 25 * 1024 * 1024;
// Photos, or pages of a scan.
const MAX_PAGES = 3;

// What a file box takes. "image/*" lets a phone offer its camera and its gallery.
export const READABLE = "application/pdf,.pdf,image/*";

export type FileProblem =
  | "notReadable"
  | "tooMany"
  | "tooBig"
  | "unreadable"
  | "noText"
  | "notLoaded";
export type ReadResult =
  | { pages: Piece[][]; problem?: undefined }
  | { pages?: undefined; problem: FileProblem };

const isPdf = ({ name, type }: File) =>
  type === "application/pdf" || name.toLowerCase().endsWith(".pdf");
const isPhoto = ({ name, type }: File) =>
  type.startsWith("image/") || /\.(?:jpe?g|png|webp|heic|heif)$/i.test(name);

const hasText = (pages: Piece[][]) =>
  pages.some((items) => items.some(({ str }) => /[\p{L}\p{N}]/u.test(str)));

// The text in a PDF, or a picture of each page when it is a scan with no text. pdf.js
// loads only when a file is picked.
async function readPdf(file: File): Promise<{ pages: Piece[][] } | { scans: Blob[] }> {
  const { extractTextItems, getDocumentProxy, renderPageAsImage } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    const { items } = await extractTextItems(pdf);
    if (hasText(items)) return { pages: items };
    const scans: Blob[] = [];
    for (let page = 1; page <= Math.min(MAX_PAGES, pdf.numPages); page++) {
      const image = await renderPageAsImage(pdf, page, { width: 2300, format: "jpeg" });
      scans.push(new Blob([new Uint8Array(image)], { type: "image/jpeg" }));
    }
    return { scans };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

// One PDF, or up to 3 photos read in order as one document. `onPhotos` is called before
// photos are read, since that takes much longer.
export async function readFiles(
  files: File[],
  { signal, onPhotos }: { signal: AbortSignal; onPhotos?: () => void },
): Promise<ReadResult> {
  const pdfs = files.filter(isPdf);
  if (!files.every((file) => isPdf(file) || isPhoto(file))) return { problem: "notReadable" };
  if (pdfs.length > 0 ? files.length > 1 : files.length > MAX_PAGES) return { problem: "tooMany" };
  if (files.some((file) => file.size > (isPdf(file) ? MAX_PDF : MAX_PHOTO))) {
    return { problem: "tooBig" };
  }
  try {
    const read = pdfs.length > 0 ? await readPdf(pdfs[0]) : { scans: files };
    if ("pages" in read) return { pages: read.pages };
    onPhotos?.();
    const { ReaderNotLoaded, readPhotos } = await import("./read-photo");
    try {
      const pages = await readPhotos(read.scans, signal);
      return hasText(pages) ? { pages } : { problem: "noText" };
    } catch (error) {
      if (error instanceof ReaderNotLoaded) return { problem: "notLoaded" };
      throw error;
    }
  } catch {
    return { problem: "unreadable" };
  }
}

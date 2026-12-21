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

// A scan can still have a little text, such as the name of the app that made it.
const isScan = (pages: Piece[][]) =>
  pages.flat().reduce((count, { str }) => count + str.replace(/[^\p{L}\p{N}]/gu, "").length, 0) <
  30 * Math.max(1, pages.length);

// A reader did not load, such as with no connection, so the file is not to blame.
export class ReaderNotLoaded extends Error {}
export const loaded = <T>(loading: Promise<T>): Promise<T> =>
  loading.catch((error) => {
    throw new ReaderNotLoaded(String(error));
  });

// pdf.js uses the global `Iterator` as soon as it loads, and stops without it. Chrome
// before 122 and Safari before 18.4 do not have it, so no PDF could be read there.
function addIterator() {
  if ("Iterator" in globalThis) return;
  const Iterator = function () {};
  Iterator.prototype = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
  Object.defineProperty(globalThis, "Iterator", {
    value: Iterator,
    writable: true,
    configurable: true,
  });
}

// pdf.js loads only when a file is picked.
async function loadPdfReader() {
  addIterator();
  const reader = await import("unpdf");
  // Loads pdf.js itself, so a failed download is not taken for a bad file.
  await reader.getResolvedPDFJS();
  return reader;
}

// The text in a PDF, or a picture of its first pages when it is a scan.
async function readPdf(file: File): Promise<{ pages: Piece[][] } | { scans: Blob[] }> {
  const { extractTextItems, getDocumentProxy, renderPageAsImage } = await loaded(loadPdfReader());
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    const { items } = await extractTextItems(pdf);
    if (!isScan(items)) return { pages: items };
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
    const { openPhotoReader } = await loaded(import("./read-photo"));
    const reader = await loaded(openPhotoReader(signal));
    try {
      const pages = await reader.read(read.scans);
      return hasText(pages) ? { pages } : { problem: "noText" };
    } finally {
      reader.close();
    }
  } catch (error) {
    return { problem: error instanceof ReaderNotLoaded ? "notLoaded" : "unreadable" };
  }
}

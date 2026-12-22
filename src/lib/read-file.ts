import type { PDFPageProxy } from "unpdf/pdfjs";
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

// How many dots across to draw a scanned page: as many as the picture on it has, since
// drawing it at any size in between blurs small print. A small one is drawn a whole number
// of times bigger, if the photo reader takes that, and a big one as big as it takes.
const MIN_SIDE = 1700;
const MAX_SIDE = 3000;
export async function scanWidth(page: PDFPageProxy, OPS: Record<string, number>): Promise<number> {
  const { fnArray, argsArray } = await page.getOperatorList();
  // How long one step across and one step up are on the page, where the picture goes.
  let place = [1, 0, 0, 1];
  const places: number[][] = [];
  let widest = { area: 0, dots: 0 };
  fnArray.forEach((fn, i) => {
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) places.push(place);
    if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) place = places.pop() ?? place;
    else if (fn === OPS.transform || fn === OPS.paintFormXObjectBegin) {
      // A form may have no size of its own.
      const [a, b, c, d] = (fn === OPS.transform ? argsArray[i] : argsArray[i][0]) ?? [1, 0, 0, 1];
      const [e, f, g, h] = place;
      place = [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
    } else if (
      fn === OPS.paintImageXObject ||
      fn === OPS.paintInlineImageXObject ||
      fn === OPS.paintImageMaskXObject
    ) {
      const [picture, width = picture?.width] = argsArray[i];
      const across = Math.hypot(place[0], place[1]);
      const area = across * Math.hypot(place[2], place[3]);
      if (width > 0 && area > widest.area) widest = { area, dots: width / across };
    }
  });
  const { width, height } = page.getViewport({ scale: 1 });
  const longest = widest.dots * Math.max(width, height);
  // No picture, or only a small one, such as a logo on a page that is drawn.
  if (widest.area < (width * height) / 2)
    return Math.round((MAX_SIDE * width) / Math.max(width, height));
  const times = Math.min(
    Math.max(1, Math.ceil(MIN_SIDE / longest)),
    // Not past what the reader takes, which would shrink it again.
    Math.floor(MAX_SIDE / longest) || MAX_SIDE / longest,
  );
  return Math.round(widest.dots * width * times);
}

// The text in a PDF, or a picture of its first pages when it is a scan.
async function readPdf(file: File): Promise<{ pages: Piece[][] } | { scans: Blob[] }> {
  const { extractTextItems, getDocumentProxy, getResolvedPDFJS, renderPageAsImage } =
    await loaded(loadPdfReader());
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    const { items } = await extractTextItems(pdf);
    if (!isScan(items)) return { pages: items };
    const { OPS } = await getResolvedPDFJS();
    const scans: Blob[] = [];
    for (let page = 1; page <= Math.min(MAX_PAGES, pdf.numPages); page++) {
      const width = await scanWidth(await pdf.getPage(page), OPS);
      const image = await renderPageAsImage(pdf, page, { width, format: "png" });
      scans.push(new Blob([new Uint8Array(image)], { type: "image/png" }));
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

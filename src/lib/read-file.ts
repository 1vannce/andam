import type { Piece } from "./page-lines";

// Reads a file's text in the browser, so the file never leaves the device.

// A study load from a school portal is a small PDF. A long scan is still read, up to this.
const MAX_FILE = 10 * 1024 * 1024;

export type FileProblem = "notPdf" | "tooBig" | "unreadable" | "noText";
export type ReadResult =
  | { pages: Piece[][]; problem?: undefined }
  | { pages?: undefined; problem: FileProblem };

// pdf.js loads only when a file is picked.
async function readPdf(file: File): Promise<Piece[][]> {
  const { extractTextItems, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    return (await extractTextItems(pdf)).items;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function readFile(file: File): Promise<ReadResult> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return { problem: "notPdf" };
  }
  if (file.size > MAX_FILE) return { problem: "tooBig" };
  try {
    const pages = await readPdf(file);
    const hasText = pages.some((items) => items.some(({ str }) => str.trim()));
    return hasText ? { pages } : { problem: "noText" };
  } catch {
    return { problem: "unreadable" };
  }
}

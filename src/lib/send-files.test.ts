import { PDFDocument } from "pdf-lib";
import { describe, expect, test } from "vitest";
import { fitsInPdf, isPhoto } from "./files";
import { PAPER_SIZES } from "./paper";
import { mergeToPdf } from "./send-files";

// A 4 by 3 pixel JPEG, the form src/lib/photo-image.ts makes in the browser.
const JPEG = new Uint8Array(
  Buffer.from(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAADAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDGooorc/Sj/9k=",
    "base64",
  ),
);

async function pdfOf(pages: number, size: [number, number] = [200, 300]) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i++) pdf.addPage(size);
  return pdf.save();
}

describe("one PDF of the user's files", () => {
  test("has a page for each photo and every page of each PDF, in order", async () => {
    const parts = [
      { photo: { bytes: JPEG, width: 4000, height: 3000 } },
      { pdf: await pdfOf(2, [100, 100]) },
      { photo: { bytes: JPEG, width: 4, height: 3 } },
    ];
    const { bytes, failed } = await mergeToPdf(parts, "a4");
    expect(failed).toBe(0);
    const pages = (await PDFDocument.load(bytes)).getPages();
    expect(pages.map((page) => page.getSize())).toEqual([
      { width: PAPER_SIZES.a4[0], height: PAPER_SIZES.a4[1] },
      { width: 100, height: 100 },
      { width: 100, height: 100 },
      { width: PAPER_SIZES.a4[0], height: PAPER_SIZES.a4[1] },
    ]);
  });

  test("counts a PDF it cannot read and keeps the rest", async () => {
    const parts = [
      { pdf: new TextEncoder().encode("not a pdf") },
      { photo: { bytes: JPEG, width: 4, height: 3 } },
    ];
    const { bytes, failed } = await mergeToPdf(parts, "short");
    expect(failed).toBe(1);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});

test("only photos and PDFs go into one PDF", () => {
  expect(["a.JPG", "b.png", "c.webp", "d.gif", "e.pdf"].every(fitsInPdf)).toBe(true);
  expect(["a.heic", "b.docx", "c.pptx", "d"].some(fitsInPdf)).toBe(false);
  expect(isPhoto("e.pdf")).toBe(false);
});

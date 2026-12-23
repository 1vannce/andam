import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, test, vi } from "vitest";
import { drivePass, keepDrivePass } from "./drive-pass";
import { extensionOf, fitsInPdf, isPhoto } from "./files";
import { PAPER_SIZES } from "./paper";
import { loadFiles, makeOnePdf, mergeToPdf } from "./send-files";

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

  test("counts a part it cannot read and keeps the rest", async () => {
    const parts = [
      { pdf: new TextEncoder().encode("not a pdf") },
      { photo: { bytes: JPEG, width: 4, height: 3 } },
      { photo: { bytes: new TextEncoder().encode("not a photo"), width: 4, height: 3 } },
    ];
    const { bytes, pages, failed } = await mergeToPdf(parts, "short");
    expect(failed).toBe(2);
    expect(pages).toBe(1);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  test("has no pages when nothing could be read", async () => {
    const { pages, failed } = await mergeToPdf([{ pdf: new Uint8Array([1, 2, 3]) }], "a4");
    expect({ pages, failed }).toEqual({ pages: 0, failed: 1 });
  });
});

describe("loading the user's files", () => {
  const APP = "https://andam.example";
  const STORAGE = "https://storage.example/uploads/file";

  afterEach(() => vi.unstubAllGlobals());

  // `fetch` as the browser sees it: `/files/<id>` sends a signed-in user on to Storage.
  function serve(
    from: (id: string) => { url: string; ok?: boolean; body?: Uint8Array<ArrayBuffer> },
  ) {
    vi.stubGlobal("location", { origin: APP });
    const fetched: string[] = [];
    vi.stubGlobal("fetch", async (path: string) => {
      fetched.push(path);
      const { url, ok = true, body = new Uint8Array() } = from(path.split("/").at(-1)!);
      return { ok, url, blob: async () => new Blob([body]) };
    });
    return fetched;
  }

  test("keeps each file's name and type", async () => {
    serve(() => ({ url: STORAGE, body: new Uint8Array([1, 2]) }));
    const { files, failed } = await loadFiles([
      { id: "a", title: "Group notes", extension: "docx" },
      { id: "b", title: "Manual.pdf", extension: "pdf" },
    ]);
    expect(failed).toEqual([]);
    expect(files.map(({ name, type, size }) => ({ name, type, size }))).toEqual([
      {
        name: "Group notes.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size: 2,
      },
      { name: "Manual.pdf", type: "application/pdf", size: 2 },
    ]);
  });

  test("never sends the sign-in page as a file after the session ends", async () => {
    serve((id) => (id === "a" ? { url: `${APP}/sign-in` } : { url: STORAGE, ok: false }));
    const { files, failed } = await loadFiles([
      { id: "a", title: "Notes", extension: "docx" },
      { id: "b", title: "Manual", extension: "pdf" },
    ]);
    expect(files).toEqual([]);
    expect(failed).toEqual(["Notes", "Manual"]);
  });

  test("saves no PDF when none of the chosen files load, and skips Word files", async () => {
    const fetched = serve(() => ({ url: `${APP}/sign-in` }));
    const pdf = await makeOnePdf(
      [
        { id: "a", title: "Manual", extension: "pdf" },
        { id: "b", title: "Notes", extension: "docx" },
      ],
      "a4",
    );
    expect({ pages: pdf.pages, failed: pdf.failed }).toEqual({ pages: 0, failed: 1 });
    expect(fetched).toEqual(["/files/a"]);
  });

  test("a Drive file that is gone does not stop the next one", async () => {
    const pages = new Uint8Array(await pdfOf(2));
    vi.stubGlobal("location", { origin: APP });
    vi.stubGlobal("fetch", async (address: string) =>
      address.includes("/gone?") ? new Response("", { status: 404 }) : new Response(pages),
    );
    keepDrivePass("pass", 3600);
    const drive = (id: string) => ({ id, title: id, extension: "pdf" as const, drive: { id, type: "application/pdf" } });
    const pdf = await makeOnePdf([drive("gone"), drive("here")], "a4");
    expect({ pages: pdf.pages, failed: pdf.failed }).toEqual({ pages: 2, failed: 0 });
    expect(pdf.gone.map(({ id }) => id)).toEqual(["gone"]);
    // Only after every file: the next tap asks for the account.
    expect(drivePass()).toBeUndefined();
  });

  test("joins the PDFs that load", async () => {
    const pages = new Uint8Array(await pdfOf(3));
    serve(() => ({ url: STORAGE, body: pages }));
    const pdf = await makeOnePdf([{ id: "a", title: "Manual", extension: "pdf" }], "a4");
    expect({ pages: pdf.pages, failed: pdf.failed }).toEqual({ pages: 3, failed: 0 });
  });
});

test("only photos and PDFs go into one PDF", () => {
  const kind = (name: string) => extensionOf(name) ?? null;
  expect(["a.JPG", "b.png", "c.webp", "d.gif", "e.pdf"].every((n) => fitsInPdf(kind(n)))).toBe(
    true,
  );
  expect(["a.heic", "b.docx", "c.pptx", "d"].some((n) => fitsInPdf(kind(n)))).toBe(false);
  expect(isPhoto("pdf")).toBe(false);
});

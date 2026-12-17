import { expect, test } from "vitest";
import { FILE_TYPES, MAX_BYTES, checkFile, opensInBrowser } from "./files";

const file = (name: string, size = 1, type = "") => ({ name, size, type });

test.each([
  [file("Notes.PDF"), "pdf", "application/pdf"],
  // Chrome and Windows do not know this type.
  [file("IMG_1.HEIC"), "heic", "image/heic"],
  [file("image", 1, "image/png"), "png", "image/png"],
  [file("v1.2 report.docx"), "docx", FILE_TYPES.docx],
  [file("full.jpg", MAX_BYTES), "jpg", "image/jpeg"],
])("%o is accepted", (input, extension, type) => {
  expect(checkFile(input)).toEqual({ extension, type });
});

test.each([
  ["another type", file("app.zip", 1, "application/zip")],
  ["another type that says it is a photo", file("page.html", 1, "image/png")],
  ["no type at all", file("notes")],
  ["an empty file", file("a.pdf", 0)],
  ["a file over the limit", file("a.pdf", MAX_BYTES + 1)],
])("%s is refused", (_case, input) => {
  expect(checkFile(input)).toEqual({ error: expect.any(String) });
});

test("photos and PDFs open in the browser, and Word files do not", () => {
  expect(["a/b.jpg", "a/b.pdf", "a/b.docx", "a/b"].map(opensInBrowser)).toEqual([
    true,
    true,
    false,
    false,
  ]);
});

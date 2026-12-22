import { expect, test } from "vitest";
import {
  FILE_TYPES,
  MAX_BYTES,
  checkFile,
  downloadName,
  inMegabytes,
  isAlmostFull,
  opensInBrowser,
} from "./files";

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

test.each([
  ["a/b.jpg", true],
  ["a/b.pdf", true],
  ["a/b.docx", false],
  // Only Safari shows it.
  ["a/b.heic", false],
  ["a/b", false],
])("%s opens in the browser: %s", (path, opens) => {
  expect(opensInBrowser(path)).toBe(opens);
});

test.each([
  ["Report.DOCX", "a/b.docx", "Report.DOCX"],
  ["A title that was cut sh", "a/b.docx", "A title that was cut sh.docx"],
  ["image", "a/b.heic", "image.heic"],
])("%s is downloaded with its ending", (title, path, name) => {
  expect(downloadName(title, path)).toBe(name);
});

test("sizes are shown in MB, never as more or full too early", () => {
  const MB = 1024 * 1024;
  expect([0, 1, 1.25 * MB, 29.99 * MB, 30 * MB].map(inMegabytes)).toEqual(["0", "0.1", "1.2", "29.9", "30"]);
  expect(isAlmostFull({ used: 23.9 * MB, limit: 30 * MB })).toBe(false);
  expect(isAlmostFull({ used: 24 * MB, limit: 30 * MB })).toBe(true);
});

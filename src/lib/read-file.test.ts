import { readFile as read } from "node:fs/promises";
import { expect, test } from "vitest";
import { findDetails, kindOf } from "./details-reader";
import { readDocument } from "./document";
import { toPdf } from "./export-pdf";
import { readFiles } from "./read-file";
import { drawSavedParts, withSavedParts } from "./saved-details";
import type { TemplateSection } from "./template-sections";

const readFile = (...files: File[]) =>
  readFiles(files, { signal: new AbortController().signal });
const pdfFile = (bytes: Uint8Array, name = "file.pdf") =>
  new File([new Uint8Array(bytes)], name, { type: "application/pdf" });

test("a worksheet Andam made gives back the details it was drawn with", async () => {
  const fields = ["Program", "Course", "Name of Student", "Name of Instructor", "Year & Section"];
  const sections: TemplateSection[] = [
    { title: "Header", instructions: "x", blank: "saved", fields },
    { title: "Body", instructions: "x" },
  ];
  const details = {
    Program: "BS in Sample Technology",
    Course: "IT 316",
    "Name of Student": "Dela Cruz, Sample A.",
    "Year & Section": "BSIT 3-1",
  };
  const document = withSavedParts(
    readDocument("# Activity 5\n\nBody words stay."),
    drawSavedParts(sections, details, "2026-12-18"),
  );
  const { bytes } = await toPdf(document, "a4", async (file) =>
    new Uint8Array(await read(`public/fonts/${file}`)).buffer,
  );
  const { pages } = await readFile(pdfFile(bytes));
  expect(kindOf(pages!)).toBe("work");
  const found = findDetails(pages!, "work", fields);
  expect(Object.fromEntries(found.map(({ label, value }) => [label, value]))).toEqual(details);
  // The name went on to a second line in its column, so it is one to check.
  expect(found.filter(({ check }) => check).map(({ label }) => label)).toEqual([
    "Name of Student",
  ]);
});

test("says what is wrong with a file it cannot use", async () => {
  expect(await readFile(pdfFile(new Uint8Array([1, 2, 3])))).toEqual({ problem: "unreadable" });
  expect(await readFile(new File(["x"], "notes.docx"))).toEqual({ problem: "notReadable" });
  const photo = new File(["x"], "photo.jpg", { type: "image/jpeg" });
  expect(await readFile(photo, photo, photo, photo)).toEqual({ problem: "tooMany" });
  expect(await readFile(photo, pdfFile(new Uint8Array([1])))).toEqual({ problem: "tooMany" });
  expect(await readFile(pdfFile(new Uint8Array(10 * 1024 * 1024 + 1)))).toEqual({
    problem: "tooBig",
  });
});

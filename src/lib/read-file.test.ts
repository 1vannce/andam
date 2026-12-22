import { readFile as read } from "node:fs/promises";
import { getResolvedPDFJS } from "unpdf";
import { expect, test } from "vitest";
import { findDetails, kindOf } from "./details-reader";
import { readDocument } from "./document";
import { toPdf } from "./export-pdf";
import { readFiles, scanWidth } from "./read-file";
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

test("a scanned page is drawn as big as the picture on it", async () => {
  const { OPS } = await getResolvedPDFJS();
  const pageOf = (list: [number, unknown[]][]) =>
    ({
      getOperatorList: async () => ({
        fnArray: list.map(([fn]) => fn),
        argsArray: list.map(([, args]) => args),
      }),
      getViewport: () => ({ width: 612, height: 792 }),
    }) as unknown as Parameters<typeof scanWidth>[0];
  // A page with a small picture, and one that fills it, inside its own frame.
  const widthOf = (dots: number, side = 1) => {
    const drawn: [number, unknown[]][] = [
      [OPS.save, []],
      [OPS.transform, [40, 0, 0, 40, 10, 10]],
      [OPS.paintImageXObject, ["logo", 900, 900]],
      [OPS.restore, []],
      [OPS.transform, [0.5, 0, 0, 0.5, 0, 0]],
      [OPS.transform, [1224 * side, 0, 0, 1584 * side, 0, 0]],
      [OPS.paintImageXObject, ["scan", dots, (dots * 792) / 612]],
    ];
    return scanWidth(pageOf(dots ? drawn : []), OPS);
  };
  expect(await widthOf(1530)).toBe(1530);
  // Small ones by a whole number, and big ones down to what the photo reader takes.
  expect(await widthOf(612)).toBe(1836);
  expect(await widthOf(5100)).toBe(2318);
  // Twice as big would be too big, and then shrunk again.
  expect(await widthOf(1275)).toBe(1275);
  // No picture on the page, or only small ones.
  expect(await widthOf(0)).toBe(2318);
  expect(await widthOf(600, 0.2)).toBe(2318);
  // A picture placed by a form that has its own size.
  const inForm = [
    [OPS.paintFormXObjectBegin, [[612, 0, 0, 792, 0, 0], null]],
    [OPS.paintImageXObject, ["scan", 1530, 1980]],
    [OPS.paintFormXObjectEnd, []],
  ] as [number, unknown[]][];
  expect(await scanWidth(pageOf(inForm), OPS)).toBe(1530);
});

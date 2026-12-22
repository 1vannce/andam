import { describe, expect, test } from "vitest";
import { plainText, readDocument, type Block } from "./document";
import { fitPhoto, placePhotos, type PhotoPart } from "./photos";
import { readWork } from "./work";

const LAB: PhotoPart[] = [
  { title: "Header", photos: false },
  { title: "Body", photos: false },
  { title: "Figures", photos: true },
  { title: "Data tables", photos: false },
  { title: "Guide questions and conclusion", photos: false },
  { title: "Documentation", photos: true },
  { title: "Sources", photos: false },
];
const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const photo = (n: number, part: string, caption = "") => ({ part, fileId: ID(n), caption });

// What each block says, with photos shown as "photo <n>: <caption>".
const outline = (blocks: Block[]) =>
  blocks.map((block) =>
    block.type === "photo"
      ? `photo ${block.fileId.at(-1)}: ${plainText(block.caption)}`
      : block.type === "heading" || block.type === "paragraph"
        ? plainText(block.runs)
        : block.type,
  );

// Every block of the text is still there, in order, with nothing changed.
const withoutPhotos = (blocks: Block[]) => blocks.filter((block) => block.type !== "photo");

describe("placing photos", () => {
  const text = [
    "## 3. Figures",
    "[BLANK: photo of the set-up]",
    "## 4. Data tables",
    "| Trial | Mass |\n|---|---|\n| 1 | 2 g |",
    "## 6. Documentation:",
    "[BLANK: photo of the activity]",
    "### Trial 1",
    "Taken at home.",
    "## 7. Sources",
    "A book.",
  ].join("\n\n");

  test("each photo goes at the end of its own part, in order, and every word stays", () => {
    const blocks = readDocument(text, "lab-worksheet");
    const placed = placePhotos(blocks, LAB, [
      photo(1, "Documentation", "  Day 1  "),
      photo(2, "Figures", "Figure 1. The set-up"),
      photo(3, "Documentation"),
    ]);
    expect(outline(placed)).toEqual([
      "3. Figures",
      "[BLANK: photo of the set-up]",
      "photo 2: Figure 1. The set-up",
      "4. Data tables",
      "table",
      "6. Documentation:",
      "[BLANK: photo of the activity]",
      // A smaller heading is still part of Documentation.
      "Trial 1",
      "Taken at home.",
      "photo 1: Day 1",
      "photo 3: ",
      "7. Sources",
      "A book.",
    ]);
    expect(withoutPhotos(placed)).toEqual(blocks);
  });

  test("a part named by a bold line, or with & or Roman numbers, is found too", () => {
    const blocks = readDocument(
      "**VI. Documentation**\n\nSee below.\n\n**Guide questions & conclusion:**\n\nIt grew.",
    );
    const placed = placePhotos(blocks, LAB, [photo(1, "Documentation")]);
    expect(outline(placed)).toEqual([
      "VI. Documentation",
      "See below.",
      "photo 1: ",
      "Guide questions & conclusion:",
      "It grew.",
    ]);
  });

  test("a part named by a numbered line, which reads as a list of one, is found too", () => {
    const blocks = readDocument(
      "6. Documentation:\n\n[BLANK: photo of the activity]\n\n7. Sources\n\nA book.",
    );
    expect(blocks[0].type).toBe("list");
    const placed = placePhotos(blocks, LAB, [photo(1, "Documentation")]);
    expect(outline(placed)).toEqual([
      "list",
      "[BLANK: photo of the activity]",
      "photo 1: ",
      "list",
      "A book.",
    ]);
    expect(withoutPhotos(placed)).toEqual(blocks);
  });

  test("a checklist that names a part does not start it", () => {
    const placed = placePhotos(
      readDocument("## To do\n\n- [x] Documentation\n\n## Documentation\n\nPhotos:"),
      LAB,
      [photo(1, "Documentation")],
    );
    expect(outline(placed)).toEqual(["To do", "list", "Documentation", "Photos:", "photo 1: "]);
  });

  test("a part the text never names gets its photos at the end, under its name", () => {
    const blocks = readDocument("# Activity 4\n\nAll done.");
    const placed = placePhotos(blocks, LAB, [photo(1, "Documentation", "Day 1")]);
    expect(outline(placed)).toEqual(["Activity 4", "All done.", "Documentation", "photo 1: Day 1"]);
    expect(withoutPhotos(placed).slice(0, blocks.length)).toEqual(blocks);
  });

  test("the last part's photos go at the very end", () => {
    const placed = placePhotos(readDocument("## Documentation\n\nPhotos:"), LAB, [
      photo(1, "Documentation"),
    ]);
    expect(outline(placed)).toEqual(["Documentation", "Photos:", "photo 1: "]);
  });

  test("photos for a part that holds none, or with no photos at all, change nothing", () => {
    const blocks = readDocument(text);
    expect(placePhotos(blocks, LAB, [photo(1, "Data tables")])).toEqual(blocks);
    expect(placePhotos(blocks, LAB, [])).toBe(blocks);
  });
});

test("a photo fits the page and is never made bigger", () => {
  const photo = { bytes: new Uint8Array(), width: 4000, height: 3000 };
  expect(fitPhoto(photo, 400, 600)).toEqual({ width: 400, height: 300 });
  expect(fitPhoto(photo, 4000, 300)).toEqual({ width: 400, height: 300 });
  expect(fitPhoto({ ...photo, width: 40, height: 30 }, 400, 600)).toEqual({
    width: 40,
    height: 30,
  });
});

test("saved work from before photos reads with none", () => {
  expect(readWork({ text: "Hi", templateKind: "module" }).photos).toEqual([]);
  expect(readWork({ text: "Hi", photos: "broken" }).photos).toEqual([]);
});

test("saved work from before saved details reads with none", () => {
  const old = readWork({ text: "Hi" });
  expect(old.savedOn).toBeUndefined();
  expect(old.details).toEqual({});
  expect(readWork({ text: "Hi", details: "broken" }).details).toEqual({});
});

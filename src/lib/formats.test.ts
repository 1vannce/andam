import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { STARTING_FORMATS } from "./template-sections";

const templates = STARTING_FORMATS;
const doc = readFileSync("docs/formats.md", "utf8").replace(/\r\n/g, "\n");

// Headings that say a little more or less than the format's name.
const NAMES: Record<string, string> = {
  "Lesson plan (semi-detailed)": "Semi-detailed lesson plan",
  "Module (curriculum lesson)": "Module",
};

// The "## 1. Lab worksheet" parts of the file, by format name.
const written = new Map(
  [...doc.matchAll(/^## \d+\. (.+)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)].map(
    ([, heading, body]) => [NAMES[heading] ?? heading, body],
  ),
);

const found = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].map((match) => match[1]);

// The part titles of one format, in order. Each format is read the one way it lists them, so
// another list in its text is not taken for parts.
function parts(name: string, body: string): string[] {
  switch (name) {
    // "1. Given: ..." or "  1. Unit title".
    case "Calculations":
    case "Module":
      return found(body, /^ *\d+\. ([^:\n]+)/gm);
    // "- I. Objectives", between the two parts drawn from saved details.
    case "Semi-detailed lesson plan":
      return [
        ...(body.includes("letterhead and footer") ? ["Letterhead and footer"] : []),
        ...found(body, /^ *- [IVX]+\. ([^(\n]+?) *(?:\(|$)/gm),
        ...found(body, /End with "(Prepared by):"/g),
      ];
    // "- **Title:** ...". Two bullets of the worksheet are about the file, not a part of it.
    case "Lab worksheet":
      return found(body, /^- \*\*(.+?):\*\*/gm).filter(
        (label) => label !== "Output" && label !== "Last step",
      );
    default:
      return found(body, /^- \*\*(.+?):\*\*/gm);
  }
}

test("docs/formats.md and the packs name the same formats", () => {
  expect([...written.keys()].sort()).toEqual(templates.map(({ name }) => name).sort());
});

test("each format has the same parts, in the same order", () => {
  expect(
    Object.fromEntries([...written].map(([name, body]) => [name, parts(name, body)])),
  ).toEqual(
    Object.fromEntries(
      templates.map(({ name, sections }) => [name, sections.map(({ title }) => title)]),
    ),
  );
});

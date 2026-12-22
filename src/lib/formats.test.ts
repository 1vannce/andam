import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

type Format = { name: string; sections: { title: string; blank?: string }[] };

const templates: Format[] = JSON.parse(readFileSync("seed/templates.json", "utf8"));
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

// The part titles of one format, in order. Most formats list them as "- **Title:**".
function parts(name: string, body: string): string[] {
  // "1. Given: ..." or "  1. Unit title".
  const numbered = found(body, /^ *\d+\. ([^:\n]+)/gm);
  if (numbered.length) return numbered;
  // "- I. Objectives", with the parts drawn from saved details told apart from them.
  const roman = found(body, /^ *- [IVX]+\. ([^(\n]+?) *(?:\(|$)/gm);
  if (roman.length) {
    return [
      ...(body.includes("letterhead and footer") ? ["Letterhead and footer"] : []),
      ...roman,
      ...found(body, /End with "(Prepared by):"/g),
    ];
  }
  const labels = found(body, /^- \*\*(.+?):\*\*/gm);
  // These two bullets of the worksheet are about the file, not a part of it.
  return name === "Lab worksheet"
    ? labels.filter((label) => label !== "Output" && label !== "Last step")
    : labels;
}

test("docs/formats.md and seed/templates.json name the same formats", () => {
  expect([...written.keys()]).toEqual(templates.map(({ name }) => name));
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

test("the blank parts table lists the same kinds", () => {
  const table = doc.split("## Blank parts")[1].split("\n## ")[0];
  const rows = table
    .split("\n")
    .filter((line) => line.startsWith("| "))
    .slice(1) // the column titles
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
  expect(rows).toEqual(
    templates.map(({ name, sections }) => [
      // The table says "Lesson plan" for the semi-detailed one.
      name === "Semi-detailed lesson plan" ? "Lesson plan" : name,
      ...["saved", "file", "result"].map(
        (kind) =>
          sections
            .filter(({ blank }) => blank === kind)
            .map(({ title }) => title)
            .join(", ") || "none",
      ),
    ]),
  );
});

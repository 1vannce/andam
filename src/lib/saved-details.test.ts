import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { templatesFileSchema } from "@/db/starter-data";
import { formatDay, today } from "./day";
import { plainText, type Block, type Run } from "./document";
import {
  drawSavedParts,
  mergeDetails,
  missingDetails,
  readDetails,
  savedLabels,
} from "./saved-details";

const starter = templatesFileSchema.parse(
  JSON.parse(readFileSync("seed/templates.json", "utf8")),
);
const sectionsOf = (kind: string) => starter.find((t) => t.kind === kind)!.sections;

// What a block says, with blanks in {braces} and table rows as "cell | cell".
const say = (runs: Run[]) =>
  runs.map(({ text, blank }) => (blank ? `{${text}}` : text)).join("");
const outline = (blocks: Block[]) =>
  blocks.flatMap((block) =>
    block.type === "table"
      ? block.rows.map((row) => row.map(say).join(" | "))
      : block.type === "paragraph"
        ? [say(block.runs)]
        : [block.type],
  );

describe("the lab worksheet header", () => {
  const details = {
    Program: "BSEd Science",
    "Name of Student": "Ana Cruz",
    "Year & Section": "3-1",
    "A.Y.": "2026-2027",
    Course: "Biology 1",
    Sem: "1st",
  };
  const { top, bottom } = drawSavedParts(sectionsOf("lab-worksheet"), details, "2026-12-18");

  test("goes at the top, in two columns with no borders, like the format says", () => {
    expect(bottom).toEqual([]);
    expect(top).toHaveLength(1);
    expect(top[0]).toMatchObject({ type: "table", header: null, borders: false });
    expect(outline(top)).toEqual([
      "Program: BSEd Science | Course: Biology 1",
      "Name of Student: Ana Cruz | Name of Instructor: {[BLANK: Name of Instructor]}",
      "Year & Section: 3-1 | Date: December 18, 2026",
      "A.Y.: 2026-2027 | Sem: 1st",
    ]);
  });
});

describe("the lesson plan", () => {
  const sections = sectionsOf("lesson-plan");

  test("has the letterhead at the top, then Prepared by and the footer at the end", () => {
    const details = {
      Letterhead: "College of Education\nCebu",
      Footer: "Page footer",
      "Group number": "3",
      Members: "Ana\nBen",
    };
    const { top, bottom } = drawSavedParts(sections, details, "2026-12-18");
    expect(outline(top)).toEqual(["College of Education\nCebu"]);
    expect(outline(bottom)).toEqual([
      "Prepared by:\nGroup number: 3\nMembers: Ana\nBen",
      "Page footer",
    ]);
    expect((bottom[0] as { runs: Run[] }).runs[0]).toEqual({ text: "Prepared by:", bold: true });
  });

  test("marks every missing detail as a blank, never as made-up text", () => {
    const { top, bottom } = drawSavedParts(sections, {}, "2026-12-18");
    expect(outline([...top, ...bottom])).toEqual([
      "{[BLANK: Letterhead]}",
      "Prepared by:\nGroup number: {[BLANK: Group number]}\nMembers: {[BLANK: Members]}",
      "{[BLANK: Footer]}",
    ]);
  });
});

test("a template with no saved parts draws nothing", () => {
  expect(drawSavedParts(sectionsOf("physics-solution"), { Program: "x" }, "2026-12-18")).toEqual({
    top: [],
    bottom: [],
  });
});

test("a detail is drawn as typed, with only the outer spaces taken off", () => {
  const value = '  Ana "Cruz" <b>\\ 100%  ';
  const { top } = drawSavedParts(sectionsOf("lab-worksheet"), { Program: value }, "2026-12-18");
  const table = top[0] as Extract<Block, { type: "table" }>;
  expect(plainText(table.rows[0][0])).toBe(`Program: ${value.trim()}`);
});

describe("labels", () => {
  test("are each template's saved fields, in order, each once, without the date", () => {
    const lab = sectionsOf("lab-worksheet");
    expect(savedLabels([lab, sectionsOf("lesson-plan"), lab])).toEqual([
      "Program",
      "Course",
      "Name of Student",
      "Name of Instructor",
      "Year & Section",
      "A.Y.",
      "Sem",
      "Letterhead",
      "Footer",
      "Group number",
      "Members",
    ]);
  });

  test("missing ones are those with no value", () => {
    const missing = missingDetails(sectionsOf("lesson-plan"), {
      Letterhead: "x",
      Footer: "  ",
    });
    expect(missing).toEqual(["Footer", "Group number", "Members"]);
  });
});

test("a Space's own detail takes the place of the profile's", () => {
  expect(mergeDetails({ Course: "A", Sem: "1st" }, { Course: "B" })).toEqual({
    Course: "B",
    Sem: "1st",
  });
  expect(mergeDetails({ Sem: "1st" })).toEqual({ Sem: "1st" });
});

test("reading from the database keeps only text values", () => {
  expect(readDetails({ Program: "BSEd", Sem: "", Year: 3, x: null })).toEqual({
    Program: "BSEd",
  });
  expect(readDetails(null)).toEqual({});
  expect(readDetails(["x"])).toEqual({});
});

describe("days", () => {
  test("read as a calendar day, whatever the time zone", () => {
    expect(formatDay("2026-01-01")).toBe("January 1, 2026");
    expect(formatDay("2026-12-31")).toBe("December 31, 2026");
  });

  test("today is the day on the device", () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(today(new Date(2026, 11, 18, 0, 1))).toBe("2026-12-18");
  });
});

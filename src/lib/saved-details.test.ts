import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { templatesFileSchema } from "@/db/starter-data";
import { formatDay, today } from "./day";
import { plainText, type Block, type Run } from "./document";
import {
  daySchema,
  drawSavedParts,
  formatsByLabel,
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
    Program: "Sample Program",
    "Name of Student": "Sample Student",
    "Year & Section": "Sample Section",
    "A.Y.": "Sample Year",
    Course: "Sample Course",
    Sem: "Sample Sem",
  };
  const { top, bottom } = drawSavedParts(sectionsOf("lab-worksheet"), details, "2026-12-18");

  test("goes at the top, in two columns with no borders, like the format says", () => {
    expect(bottom).toEqual([]);
    expect(top).toHaveLength(1);
    expect(top[0]).toMatchObject({ type: "table", header: null, borders: false });
    expect(outline(top)).toEqual([
      "Program: Sample Program | Course: Sample Course",
      "Name of Student: Sample Student | Name of Instructor: {[BLANK: Name of Instructor]}",
      "Year & Section: Sample Section | Date: December 18, 2026",
      "A.Y.: Sample Year | Sem: Sample Sem",
    ]);
  });
});

describe("the lesson plan", () => {
  const sections = sectionsOf("lesson-plan");

  test("has the letterhead at the top, then Prepared by and the footer at the end", () => {
    const details = {
      Letterhead: "Sample College\nSample City",
      Footer: "Page footer",
      "Group number": "3",
      Members: "Sample One\nSample Two",
    };
    const { top, bottom } = drawSavedParts(sections, details, "2026-12-18");
    expect(outline(top)).toEqual(["Sample College\nSample City"]);
    expect(outline(bottom)).toEqual([
      "Prepared by:\nGroup number: 3\nMembers: Sample One\nSample Two",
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
  expect(drawSavedParts(sectionsOf("calculations"), { Program: "x" }, "2026-12-18")).toEqual({
    top: [],
    bottom: [],
  });
});

test("a detail is drawn as typed, with only the outer spaces taken off", () => {
  const value = '  Sample "Name" <b>\\ 100%  ';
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

  test("each name the formats that use it, once", () => {
    const used = formatsByLabel([
      { name: "Sample format", sections: sectionsOf("lab-worksheet") },
      { name: "Other format", sections: sectionsOf("lesson-plan") },
      { name: "Sample format", sections: sectionsOf("lab-worksheet") },
    ]);
    expect(used.Program).toEqual(["Sample format"]);
    expect(used.Letterhead).toEqual(["Other format"]);
    expect(used.Date).toBeUndefined();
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
  expect(mergeDetails({ Course: "A", Sem: "Sample Sem" }, { Course: "B" })).toEqual({
    Course: "B",
    Sem: "Sample Sem",
  });
  expect(mergeDetails({ Sem: "Sample Sem" })).toEqual({ Sem: "Sample Sem" });
});

describe("labels that ask for the same thing", () => {
  const header = (...layers: Parameters<typeof mergeDetails>) =>
    outline(
      drawSavedParts(sectionsOf("lab-worksheet"), mergeDetails(...layers), "2026-12-18").top,
    ).join("\n");

  test("a detail saved only as Name prints under Name of Student", () => {
    const details = mergeDetails({ Name: "Sample Student" });
    expect(header({ Name: "Sample Student" })).toContain("Name of Student: Sample Student");
    expect(missingDetails(sectionsOf("lab-worksheet"), details)).not.toContain("Name of Student");
  });

  test("a Space's Teacher wins over a Name of Instructor in the profile", () => {
    expect(
      header({ "Name of Instructor": "Settings Teacher" }, { Teacher: "Space Teacher" }),
    ).toContain("Name of Instructor: Space Teacher");
  });

  test("two different saved values both survive", () => {
    const both = { Section: "Sample Section", "Year & Section": "Sample Year and Section" };
    expect(mergeDetails(both)).toEqual(both);
    expect(mergeDetails({ Section: "Settings Section" }, both)).toEqual(both);
    // One value in the Space takes the place of both.
    expect(mergeDetails(both, { Section: "Space Section" })).toEqual({
      Section: "Space Section",
      "Year & Section": "Space Section",
    });
  });

  test("saved work keeps its own value when today's is different", () => {
    const work = { "Name of Instructor": "Teacher that day" };
    expect(header({ Teacher: "Settings Teacher" }, { Teacher: "Space Teacher" }, work)).toContain(
      "Name of Instructor: Teacher that day",
    );
    expect(header({ Teacher: "Teacher today" }, {}, {})).toContain(
      "Name of Instructor: Teacher today",
    );
  });
});

test("reading from the database keeps only text values", () => {
  expect(readDetails({ Program: "Sample Program", Sem: "", Year: 3, x: null })).toEqual({
    Program: "Sample Program",
  });
  expect(readDetails(null)).toEqual({});
  expect(readDetails(["x"])).toEqual({});
});

describe("days", () => {
  test("only real days are taken", () => {
    expect(daySchema.safeParse("2028-02-29").success).toBe(true);
    for (const day of ["2026-02-31", "2026-02-29", "2026-13-01", "2026-1-5", ""]) {
      expect(daySchema.safeParse(day).success, day).toBe(false);
    }
  });

  test("read as a calendar day, whatever the time zone", () => {
    expect(formatDay("2026-01-01")).toBe("January 1, 2026");
    expect(formatDay("2026-12-31")).toBe("December 31, 2026");
  });

  test("today is the day on the device", () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(today(new Date(2026, 11, 18, 0, 1))).toBe("2026-12-18");
  });
});

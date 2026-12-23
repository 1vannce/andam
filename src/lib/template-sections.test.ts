import { expect, test } from "vitest";
import {
  formatsOfPacks,
  guideOf,
  isEdited,
  isStarter,
  OWN_KIND,
  PACKS,
  readSections,
  sectionSchema,
  starterFor,
  storedSectionSchema,
  STARTING_FORMATS,
} from "./template-sections";

const lab = STARTING_FORMATS.find((t) => t.kind === "lab-worksheet")!;

test("parts in the new shape are read as they are", () => {
  expect(readSections("lab-worksheet", lab.sections)).toEqual(lab.sections);
});

test("old parts of a starter kind read as the starter part with the same title", () => {
  // A lab worksheet saved before blank kinds: the header was the AI's, and the data
  // tables were blank with older instructions.
  const old = [
    { title: "Header", instructions: "Old header rule.", leaveBlank: false },
    { title: "Data tables", instructions: "Always leave them blank.", leaveBlank: true },
    { title: "Body", instructions: "Old body rule.", leaveBlank: false },
  ];
  const byTitle = (title: string) => lab.sections.find((s) => s.title === title);
  expect(readSections("lab-worksheet", old)).toEqual([
    byTitle("Header"),
    byTitle("Data tables"),
    byTitle("Body"),
  ]);
  expect(readSections("lab-worksheet", old).map((s) => s.blank)).toEqual([
    "saved",
    "result",
    undefined,
  ]);
});

test("other old parts keep their text, and a part the user filled becomes a result", () => {
  const old = [
    { title: "My data", instructions: "Leave it.", leaveBlank: true },
    { title: "Essay", instructions: "Write it.", leaveBlank: false },
  ];
  // An unknown kind, and a starter kind with a title it does not have.
  for (const kind of ["letter", "lab-worksheet"]) {
    expect(readSections(kind, old)).toEqual([
      { title: "My data", instructions: "Leave it.", blank: "result" },
      { title: "Essay", instructions: "Write it." },
    ]);
  }
});

test("a saved part needs its labels, and other kinds take none", () => {
  const part = { title: "Header", instructions: "Labels only." };
  expect(sectionSchema.safeParse({ ...part, blank: "saved" }).success).toBe(false);
  expect(sectionSchema.safeParse({ ...part, blank: "saved", fields: [] }).success).toBe(false);
  expect(sectionSchema.safeParse({ ...part, blank: "file", fields: ["A"] }).success).toBe(false);
  expect(sectionSchema.safeParse({ ...part, blank: "other" }).success).toBe(false);
  expect(sectionSchema.safeParse({ ...part, blank: "saved", fields: ["A"] }).success).toBe(true);
});

test("a part cannot mix the old and new shapes", () => {
  const part = { title: "Data", instructions: "Copy it.", blank: "result", leaveBlank: true };
  expect(storedSectionSchema.safeParse(part).success).toBe(false);
});

test("a starting format reads as not edited, and any change to it as edited", () => {
  const starter = { kind: "lab-worksheet", ...starterFor("lab-worksheet")! };
  expect(starter.name).toBe(lab.name);
  expect(isEdited(starter)).toBe(false);
  expect(isEdited({ ...starter, name: "My lab" })).toBe(true);
  expect(isEdited({ ...starter, rules: starter.rules.slice(1) })).toBe(true);
  const sections = starter.sections.map((s, i) => (i === 0 ? { ...s, instructions: "Mine." } : s));
  expect(isEdited({ ...starter, sections })).toBe(true);
  // A kind with no starting format has nothing to go back to.
  expect(starterFor("own-kind")).toBeUndefined();
  expect(isEdited({ kind: "own-kind", name: "Own", sections: [], rules: [] })).toBe(false);
});

test("the formats made from public sources are starters, and no others", () => {
  for (const { id, formats } of PACKS) {
    const made = ["engineering", "accountancy", "business"].includes(id);
    for (const { kind, work } of formats) {
      expect(isStarter(kind), kind).toBe(made || work === true);
    }
  }
  expect(isStarter("own")).toBe(false);
});

// An account keeps only these fields, and the seed refuses any other.
test("whether a format is a starter is not in what an account gets", () => {
  for (const format of [...STARTING_FORMATS, ...formatsOfPacks(["engineering"])]) {
    expect(Object.keys(format)).toEqual(["name", "kind", "sections", "rules"]);
  }
});

test("the courses with an exam ahead have its topics, each with an ID of its own", () => {
  const exams = Object.fromEntries(
    PACKS.flatMap(({ id, review }) => (review ? [[id, review.map((exam) => exam.id)]] : [])),
  );
  expect(exams).toEqual({
    education: ["let"],
    it: ["it-passport"],
    engineering: ["ce", "ee", "ece", "me"],
    accountancy: ["cpale"],
  });

  const ids = PACKS.flatMap(({ review = [] }) =>
    review.flatMap(({ id, topics }) => [
      id,
      ...topics.flatMap((topic) => [topic.id, ...(topic.subtopics ?? []).map((sub) => sub.id)]),
    ]),
  );
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  // A subtopic's ID starts with its topic's, so a tag tells both.
  for (const { review = [] } of PACKS) {
    for (const { id, subtopics = [] } of review.flatMap(({ topics }) => topics)) {
      for (const sub of subtopics) expect(sub.id.startsWith(`${id}-`), sub.id).toBe(true);
    }
  }
});

test("each starting format has a short guide, which is not in what an account gets", () => {
  for (const { formats } of PACKS) {
    for (const { kind, guide } of formats) {
      expect(guideOf(kind)).toEqual(guide);
      // Short enough for a card and for one look on a phone.
      expect(guide.about.length, kind).toBeLessThanOrEqual(80);
      expect(guide.ready.length, kind).toBeLessThanOrEqual(110);
      expect(guide.example.length, kind).toBeLessThanOrEqual(130);
      for (const line of Object.values(guide)) expect(line, kind).toMatch(/[.)]$/);
    }
  }
  expect(guideOf(OWN_KIND)).toBeUndefined();
  for (const format of STARTING_FORMATS) expect(format).not.toHaveProperty("guide");
});

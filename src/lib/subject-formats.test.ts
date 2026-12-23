import { expect, test } from "vitest";
import { suggestedFormats } from "./subject-formats";
import { formatsOfPacks, OWN_KIND, PACKS, STARTING_FORMATS } from "./template-sections";

// Someone who has had both courses keeps the formats of both.
const EDUCATION_AND_IT = formatsOfPacks(["education", "it"]);

const kindsFor = (name: string, formats: { kind: string }[] = EDUCATION_AND_IT) =>
  suggestedFormats(name, formats).map(({ kind }) => kind);

test.each([
  ["CELL BIOLOGY (LAB)", ["lab-worksheet"]],
  ["General Physics Laboratory", ["lab-worksheet", "calculations"]],
  ["Field Study 1", ["field-study-log", "observation-log", "reflection-journal"]],
  [
    "Practice Teaching",
    ["practice-teaching-log", "reflection-journal", "lesson-plan-ilaw", "module"],
  ],
  ["Assessment in Learning 2", ["teacher-test"]],
  ["NETWORKING 2", ["networking-lab"]],
  ["Information Management", ["database-design"]],
  [
    "Systems Integration and Architecture 1",
    ["system-flow", "use-case-document", "database-design", "test-checklist"],
  ],
  ["Methods of Research", ["research-outline", "consent-letter"]],
])("%s suggests its formats", (name, kinds) => {
  expect(kindsFor(name)).toEqual(kinds);
});

test.each([
  ["engineering", "Fluid Mechanics", ["engineering-problem-solution"]],
  ["engineering", "Fluid Mechanics (Lab)", ["engineering-lab-report", "engineering-problem-solution"]],
  ["engineering", "Design Project 1", ["design-report", "engineering-problem-solution"]],
  ["engineering", "Engineering Drawing and Plans", ["plates-list"]],
  [
    "accountancy",
    "Intermediate Accounting 1",
    ["journal-entries", "accounting-worksheet", "financial-statements"],
  ],
  ["accountancy", "Income Taxation", ["income-tax-computation"]],
  ["accountancy", "Auditing and Assurance Principles", ["accounting-case-analysis"]],
  ["business", "Principles of Marketing", ["marketing-plan", "business-case-analysis"]],
  ["business", "Strategic Management", ["business-case-analysis"]],
  ["business", "Feasibility Study", ["feasibility-plan"]],
  ["business", "PRACTICUM 1", ["practicum-report"]],
])("for %s, %s suggests its formats", (course, name, kinds) => {
  expect(kindsFor(name, formatsOfPacks([course]))).toEqual(kinds);
});

test("a name with no hint, or only part of one, suggests nothing", () => {
  expect(kindsFor("Collaboration Skills")).toEqual([]);
  expect(kindsFor("Philippine History", STARTING_FORMATS)).toEqual([]);
  expect(kindsFor("", STARTING_FORMATS)).toEqual([]);
});

test("suggests only formats the user has, and never their own ones", () => {
  expect(kindsFor("Physics Lab", [{ kind: "calculations" }, { kind: OWN_KIND }])).toEqual([
    "calculations",
  ]);
});

test("every kind is in one pack only, and hints name formats of their own pack", () => {
  const kinds = STARTING_FORMATS.map(({ kind }) => kind);
  expect(new Set(kinds).size).toBe(kinds.length);
  expect(kinds).not.toContain(OWN_KIND);
  for (const { id, formats, subjectHints } of PACKS) {
    const own = formats.map(({ kind }) => kind);
    for (const hint of subjectHints) {
      for (const kind of hint.formats) expect(own, id).toContain(kind);
      // Names are compared in lower case, with one space between words.
      for (const words of hint.words) expect(words).toMatch(/^[a-z0-9]+( [a-z0-9]+)*$/);
    }
  }
});

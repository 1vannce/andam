import { describe, expect, test } from "vitest";
import { reviewDetails, tickedDetails } from "./details-review";

const labels = ["Name", "Name of Student", "Section", "A.Y.", "Sem", "Letterhead", "Teacher", "Own"];
const ticks = (review: ReturnType<typeof reviewDetails>) =>
  review.rows.map(({ label, now, ticked }) => [label, now, ticked]);

describe("in Settings", () => {
  test("an empty detail starts ticked, a filled or guessed one does not", () => {
    const review = reviewDetails({
      kind: "work",
      labels,
      saved: { "Name of Student": "Old Name" },
      found: [
        { label: "Name", value: "New Name" },
        { label: "Sem", value: "2nd Semester" },
        { label: "Letterhead", value: "Sample College", check: true },
      ],
    });
    expect(ticks(review)).toEqual([
      ["Name", "Old Name", false],
      ["Sem", undefined, true],
      ["Letterhead", undefined, false],
    ]);
    // Only the ticked one is saved.
    expect(tickedDetails(review.rows)).toEqual({ Sem: "2nd Semester" });
  });

  test("a study load's newer semester, year and section start ticked, its name does not", () => {
    const found = [
      { label: "Name", value: "New Name" },
      { label: "Year & Section", value: "BSIT 3-1" },
      { label: "A.Y.", value: "2026-2027" },
      { label: "Sem", value: "1st Semester" },
    ];
    const saved = { Name: "Old Name", Section: "BSIT 2-1", "A.Y.": "2025-2026", Sem: "2nd Semester" };
    const ticked = (kind: "load" | "work") =>
      reviewDetails({ kind, labels, saved, found }).rows.map((row) => row.ticked);
    expect(ticked("load")).toEqual([false, true, true, true]);
    expect(ticked("work")).toEqual([false, false, false, false]);
    // A section with no year in it can be less than what is saved.
    const [row] = reviewDetails({
      kind: "load",
      labels,
      saved,
      found: [{ label: "Section", value: "A" }],
    }).rows;
    expect(row.ticked).toBe(false);
  });

  test("what is already saved is not asked again", () => {
    const review = reviewDetails({
      kind: "load",
      labels,
      saved: { Name: "Sample  Person" },
      found: [{ label: "Name of Student", value: "SAMPLE PERSON" }],
    });
    expect(review).toEqual({ rows: [], forSubjects: [] });
  });

  test("what changes per subject is only listed", () => {
    const review = reviewDetails({
      kind: "work",
      labels,
      saved: {},
      found: [
        { label: "Teacher", value: "Sample Teacher" },
        { label: "Own", value: "x" },
        { label: "Program", value: "No format asks for it" },
      ],
    });
    expect(review.rows).toEqual([]);
    expect(review.forSubjects).toEqual([
      { label: "Teacher", value: "Sample Teacher" },
      { label: "Own", value: "x" },
    ]);
  });
});

test("a subject is filled with its own, beside the value it gets from Settings", () => {
  const review = reviewDetails({
    kind: "work",
    labels,
    saved: {},
    fromSettings: { Name: "Sample Person", Sem: "1st Semester" },
    found: [
      { label: "Name", value: "Sample Person" },
      { label: "Sem", value: "2nd Semester" },
      { label: "Teacher", value: "Sample Teacher" },
    ],
  });
  expect(ticks(review)).toEqual([
    ["Teacher", undefined, true],
    ["Sem", "1st Semester", false],
  ]);
  expect(review.rows[1].nowInSettings).toBe(true);
  expect(review.forSubjects).toEqual([]);
});

test("a pair is saved under both labels, and an emptied box clears nothing", () => {
  const { rows } = reviewDetails({
    kind: "work",
    labels,
    saved: {},
    found: [
      { label: "Name of Student", value: "Sample Person" },
      { label: "Sem", value: "1st Semester" },
    ],
  });
  expect(rows[0]).toMatchObject({ label: "Name", alsoFills: ["Name of Student"] });
  expect(tickedDetails(rows.map((row) => (row.label === "Sem" ? { ...row, value: " " } : row)))).toEqual(
    { Name: "Sample Person", "Name of Student": "Sample Person" },
  );
});

import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { templatesFileSchema } from "@/db/starter-data";
import { detailId, groupDetails } from "./detail-help";
import { savedLabels } from "./saved-details";
import { TEXT } from "./text";

const starter = templatesFileSchema.parse(
  JSON.parse(readFileSync("seed/templates.json", "utf8")),
);
const labels = savedLabels(starter.map((t) => t.sections));

test("every saved label of the starting formats has a help line and an example", () => {
  for (const label of labels) {
    const id = detailId(label)!;
    expect(id, label).toBeDefined();
    for (const strings of Object.values(TEXT)) {
      expect(strings[`details.help.${id}`], label).toBeTruthy();
      expect(strings[`details.example.${id}`], label).toBeTruthy();
    }
  }
});

test("Settings lists what changes per subject third, and closed", () => {
  expect(groupDetails(labels, false)).toEqual([
    {
      group: "you",
      open: true,
      labels: ["Name", "Name of Student", "Section", "Year & Section", "Program", "A.Y.", "Sem"],
    },
    { group: "school", open: true, labels: ["Letterhead", "Footer"] },
    {
      group: "subject",
      open: false,
      labels: ["Subject", "Teacher", "Name of Instructor", "Course", "Group number", "Members"],
    },
  ]);
});

test("a subject's page puts it first, and only it starts open", () => {
  expect(groupDetails(labels, true).map(({ group, open }) => [group, open])).toEqual([
    ["subject", true],
    ["you", false],
    ["school", false],
  ]);
});

test("a label of the user's own goes in a last group, and no label is lost", () => {
  const all = [...labels, "Sample label"];
  const settings = groupDetails(all, false);
  expect(settings.at(-1)).toEqual({ group: "formats", open: true, labels: ["Sample label"] });
  expect(groupDetails(all, true).at(-1)).toMatchObject({ group: "formats", open: false });
  expect(settings.flatMap((g) => g.labels).sort()).toEqual([...all].sort());
  expect(detailId("Sample label")).toBeUndefined();
});

test("a known label is found whatever its letters' case", () => {
  expect(detailId(" letterhead ")).toBe("letterhead");
});

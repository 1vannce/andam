import { describe, expect, test } from "vitest";
import { detailBoxes, detailId, detailNameKey, groupDetails, joinPairs, keptInSettings, unsent } from "./detail-help";
import { savedLabels } from "./saved-details";
import { TEXT } from "./text";
import { STARTING_FORMATS } from "./template-sections";

const labels = savedLabels(STARTING_FORMATS.map((t) => t.sections));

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

describe("labels that ask for the same thing", () => {
  const box = (label: string, saved: Record<string, string>, asked = labels) =>
    detailBoxes(asked, saved).find((box) => box.label === label);

  test("share one box, which saves both", () => {
    const boxes = detailBoxes([...labels, "Sample label"], { Name: "Sample Student" });
    expect(boxes.filter(({ writes }) => writes.length > 1)).toEqual(
      expect.arrayContaining([
        {
          label: "Name",
          fills: ["Name", "Name of Student"],
          writes: ["Name", "Name of Student"],
        },
        {
          label: "Teacher",
          fills: ["Teacher", "Name of Instructor"],
          writes: ["Teacher", "Name of Instructor"],
        },
        {
          label: "Section",
          fills: ["Section", "Year & Section"],
          writes: ["Section", "Year & Section"],
        },
      ]),
    );
    expect(boxes).toHaveLength(labels.length + 1 - 3);
    expect(box("Subject", {})?.writes).toEqual(["Subject"]);
    expect(box("Course", {})?.writes).toEqual(["Course"]);
  });

  test("have a box each while their saved values are different", () => {
    const saved = { Teacher: "Sample Teacher", "Name of Instructor": "Other Teacher" };
    expect(joinPairs(saved)).toEqual(saved);
    expect(box("Teacher", saved)).toEqual({
      label: "Teacher",
      fills: ["Teacher"],
      writes: ["Teacher"],
      differsFrom: "Name of Instructor",
    });
    expect(box("Name of Instructor", saved)).toMatchObject({
      writes: ["Name of Instructor"],
      differsFrom: "Teacher",
    });
    // Both show even when the formats ask for only one of them.
    for (const asked of Object.keys(saved)) {
      expect(detailBoxes([asked], saved).map(({ label }) => label).sort()).toEqual(
        Object.keys(saved).sort(),
      );
    }
    // Clearing one, or making them the same, joins them again.
    for (const other of ["", "Sample Teacher "]) {
      expect(box("Name of Instructor", { ...saved, "Name of Instructor": other })).toBeUndefined();
      expect(box("Teacher", { ...saved, "Name of Instructor": other })?.writes).toHaveLength(2);
    }
  });

  test("show the only label the formats ask for, with the value saved under either", () => {
    const saved = { Name: "Sample Student" };
    expect(detailBoxes(["Name of Student"], saved)).toEqual([
      {
        label: "Name of Student",
        fills: ["Name of Student"],
        writes: ["Name", "Name of Student"],
      },
    ]);
    expect(joinPairs(saved)).toEqual({
      Name: "Sample Student",
      "Name of Student": "Sample Student",
    });
  });
});

test("Settings keeps only the subject boxes that hold a value or are being typed in", () => {
  const subject = ["Subject", "Teacher", "Name of Instructor", "Course"];
  expect(keptInSettings(subject, {})).toEqual([]);
  expect(keptInSettings(subject, { Course: "  " })).toEqual([]);
  // A pair's other label fills the box too, once joined.
  expect(keptInSettings(subject, joinPairs({ "Name of Instructor": "Sample Teacher" }))).toEqual([
    "Teacher",
    "Name of Instructor",
  ]);
  // Emptied while typing: still there until saved.
  expect(keptInSettings(subject, { Subject: "Biology" }, { Subject: "" })).toEqual(["Subject"]);
  expect(keptInSettings(subject, {}, { Course: "BSED" })).toEqual(["Course"]);
});

test("only what was sent leaves the boxes after a save", () => {
  const sent = { Teacher: "One", Name: "Sample" };
  expect(unsent({ Teacher: "One two", Name: "Sample", Section: "A" }, sent)).toEqual({
    Teacher: "One two",
    Section: "A",
  });
  expect(unsent(sent, sent)).toEqual({});
});

test("only three labels show under a clearer name", () => {
  expect(detailNameKey("A.Y.")).toBe("details.name.academicYear");
  expect(detailNameKey("Sem")).toBe("details.name.semester");
  expect(detailNameKey("Course")).toBe("details.name.course");
  expect(detailNameKey("Program")).toBeUndefined();
  expect(detailNameKey("Course title")).toBeUndefined();
});

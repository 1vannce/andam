import { expect, test } from "vitest";
import { addReady, toDraft } from "@/app/(app)/formats/new/format-draft";
import { ownWorkLeft, soundsLikeOwnWork } from "./own-work";
import { readFormatAnswer } from "./sample-format";

const LIMITS = { name: 80, title: 80, instructions: 500, parts: 20, rule: 200, rules: 20 };

// The headings that get the note, from an answer that gives every part to the AI.
const noted = (parts: [title: string, write: string][]) =>
  readFormatAnswer(
    parts.map(([title, write]) => `PART: ${title}\nFILLED BY: AI\nWRITE: ${write}`).join("\n"),
    LIMITS,
  )!
    .sections.filter(soundsLikeOwnWork)
    .map(({ title }) => title);

test("in a lab report, what the student used, did and measured is pointed out", () => {
  expect(
    noted([
      ["I. Objectives", "Two numbered objectives on what the experiment measures."],
      ["II. Materials", "A bulleted list with the amount of each."],
      ["III. Procedure", "Numbered steps in the past tense."],
      ["IV. Data and Results", "One table with a caption above it."],
      ["V. Analysis", "One paragraph that explains the measured values."],
      ["VI. Conclusion", "Three sentences that answer the objectives from the results."],
      ["VII. References", "APA 7, at least two."],
    ]),
  ).toEqual(["II. Materials", "III. Procedure", "IV. Data and Results"]);
});

test("in a rubric, the interview is pointed out by its heading or its directions", () => {
  expect(
    noted([
      ["Background of the business", "One paragraph on what it sells."],
      ["Interview with the owner", "At least five answers."],
      ["Voices from the community", "Two quotes from the people you interviewed."],
      ["Recommendation", "One idea, based on the interview."],
    ]),
  ).toEqual(["Interview with the owner", "Voices from the community"]);
});

test("a lesson plan can get the note too", () => {
  expect(
    noted([
      ["Objectives", "Three, for knowledge, skills and attitude."],
      ["Materials", "What the class needs."],
      ["Procedure", "Motivation, lesson proper and closing."],
      ["Assignment", "One task to do at home."],
    ]),
  ).toEqual(["Materials", "Procedure"]);
});

test.each([
  ["Raw data", "A table."],
  ["Data (3 trials)", "A table."],
  ["Results and Discussion", "Two paragraphs."],
  ["Set-up", "Describe the equipment that you used."],
  ["Presentation, Analysis and Interpretation of Data", "Tables, each with a paragraph."],
  ["Mga Kagamitan", "Isang listahan."],
  ["Panayam", "Limang sagot."],
  ["Notes", "Record what you have observed."],
  ["My week", "Your own experience at the site."],
])("%s is the student's own", (title, write) => {
  expect(noted([[title, write]])).toEqual([title]);
});

test.each([
  ["Introduction", "Say what was observed in earlier studies."],
  ["Summary of findings", "One paragraph."],
  ["Analysis of data", "Explain the trend."],
  ["Expected results", "What should happen."],
  ["Data structures", "Name each one and why it fits."],
  ["Interview questions", "Ten questions, from easy to hard."],
  ["Survey Instrument", "Ten items on a scale of 1 to 5."],
  ["Script", "In your own words, with ten interview questions."],
  ["Body", "Three paragraphs, each with one main idea."],
])("%s is left to the AI", (title, write) => {
  expect(noted([[title, write]])).toEqual([]);
});

test("a part keeps its note while its heading changes, and a new part does not take it over", () => {
  const sections = [
    { title: "I. Objectives", instructions: "Two." },
    { title: "II. Materials", instructions: "A list." },
  ];
  const { parts } = toDraft({ name: "", sections, rules: [] });
  const keys = (now: typeof parts) => ownWorkLeft(sections, now).map(({ key }) => key);
  expect(keys(parts)).toEqual([1]);
  expect(keys([parts[0], { ...parts[1], title: "" }])).toEqual([1]);
  expect(keys([{ ...parts[1], title: "Materials" }, parts[0]])).toEqual([1]);

  // The new part gets the key of the last one, which was removed.
  const added = addReady([parts[0]], { title: "Steps", instructions: "A numbered list." });
  expect(added.key).toBe(1);
  expect(keys(added.parts)).toEqual([]);
});

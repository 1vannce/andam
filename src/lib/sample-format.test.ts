import { expect, test } from "vitest";
import { readFormatAnswer, samplePrompt } from "./sample-format";

const LIMITS = { name: 20, title: 20, instructions: 60, parts: 3, rule: 30, rules: 2 };
const read = (answer: string) => readFormatAnswer(answer, LIMITS);

test("an answer becomes a format, with who fills each part", () => {
  expect(
    read(`NAME: Lab report
PART: Heading
FILLED BY: MY DATA
WRITE: Name and section.
PART: Set-up
FILLED BY: MY PHOTOS
WRITE: One photo.

PART: Discussion
FILLED BY: AI
WRITE: Two paragraphs
with one source.
RULE: Use APA 7.`),
  ).toEqual({
    name: "Lab report",
    sections: [
      { title: "Heading", instructions: "Name and section.", blank: "result" },
      { title: "Set-up", instructions: "One photo.", blank: "file" },
      { title: "Discussion", instructions: "Two paragraphs with one source." },
    ],
    rules: ["Use APA 7."],
  });
});

test("bold marks, bullets, a code block and extra words around the lines are left out", () => {
  expect(
    read(`Sure! Here is the format:
\`\`\`
**NAME:** Essay
- **PART:** I. Introduction
  - **FILLED BY:** AI
  - **WRITE:** One paragraph.
\`\`\`
Let me know if you need more.`),
  ).toEqual({
    name: "Essay",
    sections: [{ title: "I. Introduction", instructions: "One paragraph." }],
    rules: [],
  });
});

test("same headings get a number, and too much is cut to what a format holds", () => {
  const format = read(
    ["PART: Trial", "PART: trial", "PART: Trial", "PART: Fourth", "RULE: a", "RULE: b", "RULE: c"].join("\n"),
  )!;
  expect(format.sections.map(({ title }) => title)).toEqual(["Trial", "trial 2", "Trial 3"]);
  expect(format.rules).toEqual(["a", "b"]);
});

test("an answer with no parts is not a format", () => {
  expect(read("I cannot read this sample.")).toBeNull();
});

test("the prompt holds the sample and asks for the format only", () => {
  const prompt = samplePrompt("  I. Title  ");
  expect(prompt).toContain("--- SAMPLE ---\nI. Title\n--- END OF SAMPLE ---");
  expect(prompt).toContain("Leave out the sample's own topic, answers, names, numbers and scores.");
});

import { expect, test } from "vitest";
import { checkAnswer, neededHeadings } from "./check-answer";
import { isStartingPart, STARTING_FORMATS, type TemplateSection } from "./template-sections";

const needed = [{ heading: "Key ideas" }, { heading: "Examples" }, { heading: "Quick check" }];

test("headings are found however the AI wrote them", () => {
  for (const [ideas, examples, check] of [
    ["## Key ideas", "## Examples", "## Quick check"],
    ["# 1. Key Ideas:", "**Examples**", "III. Quick check"],
    ["2. Key ideas", "**Examples:** a leaf.", "### Quick check (5 items)"],
  ]) {
    expect(checkAnswer(`${ideas}\n\nText.\n\n${examples}\n\nText.\n\n${check}\n\nText.`, needed)).toEqual({
      missing: [],
      order: [],
      blanks: [],
    });
  }
});

test("a missing heading is named, and a word in a sentence is not a heading", () => {
  const { missing } = checkAnswer("## Key ideas\n\nExamples are below, in the quick check.", needed);
  expect(missing).toEqual(["Examples", "Quick check"]);
  expect(checkAnswer("## Key ideas and more\n\n## Examples", needed).missing).toContain("Key ideas");
});

test("another order shows the order of the answer", () => {
  const { order, missing } = checkAnswer("## Examples\n\na\n\n## Key ideas\n\nb", needed);
  expect(order).toEqual(["Examples", "Key ideas"]);
  expect(missing).toEqual(["Quick check"]);
});

test("each blank is listed, also in a table", () => {
  const text = "## Key ideas\n\n[BLANK: my name] and [BLANK]\n\n| a |\n|---|\n| [blank: volume] |";
  expect(checkAnswer(text, []).blanks).toEqual(["my name", "", "volume"]);
});

test("the text decides nothing: an empty answer and one with no parts are fine", () => {
  expect(checkAnswer("", [])).toEqual({ noNeeded: true, missing: [], order: [], blanks: [] });
});

const headings = (sections: TemplateSection[]) => neededHeadings(sections, isStartingPart("own"));
const starting = (kind: string) => STARTING_FORMATS.find((format) => format.kind === kind)!.sections;

test("a starting format asks only for the headings its parts name", () => {
  expect(headings(starting("letter"))).toEqual([]);
  expect(headings(starting("simple-notes"))).toEqual([
    { heading: "Topic", optional: true },
    { heading: "Key ideas" },
    { heading: "Explained simply" },
    { heading: "Examples" },
    { heading: "Quick check" },
  ]);
  // The heading is not always the name of the part.
  expect(headings(starting("bank-reconciliation"))).toContainEqual({ heading: "Balance per bank" });
  expect(headings(starting("financial-statements"))).toContainEqual({
    heading: "Statement of cash flows",
    optional: true,
  });
  // The user's own results and photos keep their heading, and the app draws the header.
  const lab = headings(starting("lab-worksheet"));
  expect(lab).toContainEqual({ heading: "Data tables" });
  expect(lab).toContainEqual({ heading: "Body", optional: true });
  expect(lab.map(({ heading }) => heading)).not.toContain("Header");
});

const missing = (text: string, ...names: string[]) =>
  checkAnswer(text, names.map((heading) => ({ heading }))).missing;

test("parts in one numbered list, or as plain lines above their text, are found", () => {
  expect(checkAnswer("1. Key ideas\n   - x\n2. Examples\n   - y\n3. Quick check\n   - z", needed).missing).toEqual([]);
  expect(checkAnswer("Key ideas:\nfoo\n\nExamples:\nbar\n\nQuick check:\nbaz", needed).missing).toEqual([]);
  expect(checkAnswer("- Key ideas\n- Examples\n- Quick check", needed).missing).toHaveLength(3);
});

test.each([
  ["## 🔑 Key ideas", "Key ideas"],
  ["## Examples ✅", "Examples"],
  ["## What’s next", "What's next"],
  ["## II – Subject Matter", "Subject matter"],
  ["## III Procedure", "Procedure"],
  ["**Quick check (5 items)**", "Quick check"],
  ["## Part I: Reading", "Part I"],
  ["## Part II. Writing", "Part II"],
  ["## Civil status", "Civil status"],
  ["## 1. I. Objectives", "I. Objectives"],
  ["1. A. Activity", "A. Activity"],
  ["## 1. Part I", "Part I"],
  ["## Q & A", "Q and A"],
])("%s names the part %s", (line, name) => {
  expect(missing(`${line}\n\nText.`, name)).toEqual([]);
});

test("two parts with one name are told apart by their letters, or counted", () => {
  const parts = ["A. Activity", "B. Activity"];
  expect(missing("## A. Activity\n\nx", ...parts)).toEqual(["B. Activity"]);
  expect(missing("## A) Activity\n\nx\n\n## B) Activity\n\ny", ...parts)).toEqual([]);
  expect(missing("## Activity\n\nx\n\n## Activity\n\ny", ...parts)).toEqual([]);
  expect(missing("## Activity\n\nx", ...parts)).toEqual(["B. Activity"]);
});

test("a step that only a later problem has is not out of order", () => {
  const steps = ["Given", "Formula", "Derivation", "Solution"].map((heading) => ({ heading }));
  const problem = (...names: string[]) => names.map((name) => `**${name}**\n\nx`).join("\n\n");
  const answer = `${problem("Given", "Formula", "Solution")}\n\n${problem("Given", "Formula", "Derivation", "Solution")}`;
  expect(checkAnswer(answer, steps).order).toEqual([]);
});

test("code has no blanks, and a blank that never closes takes no more text", () => {
  expect(checkAnswer("```\nboard[blank] = tile;\n```\n\n[BLANK: date]", []).blanks).toEqual(["date"]);
  expect(checkAnswer("[BLANK: my name\n\nLong text.\n\n[BLANK: date]", []).blanks).toEqual(["date"]);
});

test("bold labels on lines under each other are found", () => {
  expect(checkAnswer("🔑 **Key ideas:** x\n**Examples:** y\n**Quick check:** z", needed)).toEqual({ missing: [], order: [], blanks: [] });
});

test("bold bullets and a numbered line are parts, and a sentence that starts in bold is not", () => {
  expect(missing("- **Key ideas:** x\n- **Examples:** y", "Key ideas", "Examples")).toEqual([]);
  expect(missing("## Data tables\n\nx\n\n6. Documentation:\n\ny", "Data tables", "Documentation")).toEqual([]);
  expect(missing("## Key ideas\n\n**Examples** of cells are many.", "Key ideas", "Examples")).toEqual(["Examples"]);
});

test("a blank after a part with a photo still counts under the next heading", () => {
  const text = "## Documentation\n\n[BLANK: photo]\n\n### Setup\n\n[BLANK: photo]\n\n## References\n\n[BLANK: author]";
  expect(checkAnswer(text, [{ heading: "Documentation" }], ["Documentation", "Documentation"]).blanks).toEqual(["author"]);
});

test("a format with no fixed headings says so", () => {
  expect(checkAnswer("x", headings(starting("module"))).noNeeded).toBe(true);
});

test("a plain numbered list after a bold line is the parts", () => {
  const text = "**Topic:** Cells\n\n1. Key ideas\n2. Examples\n3. Quick check";
  expect(missing(text, "Topic", "Key ideas", "Examples", "Quick check")).toEqual([]);
});

test("two parts with the same heading need two", () => {
  expect(checkAnswer("## Results\n\nx", [{ heading: "Results" }, { heading: "Results:" }])).toEqual({ missing: ["Results:"], order: [], blanks: [] });
  expect(missing("## Results\n\nx\n\n## Results\n\ny", "Results", "Results")).toEqual([]);
});

test("each photo fills one blank", () => {
  const text = "## Photos\n\n[BLANK: photo of a]\n\n[BLANK: photo of b]";
  expect(checkAnswer(text, [{ heading: "Photos" }], ["Photos"]).blanks).toEqual(["photo of b"]);
});

test("an answer in one code block is read", () => {
  const text = "Here it is:\n\n```markdown\n## Key ideas\n\nx\n\n## Examples\n\n[BLANK: y]\n```";
  expect(checkAnswer(text, [{ heading: "Key ideas" }, { heading: "Examples" }])).toEqual({ missing: [], order: [], blanks: ["y"] });
});

test("what a user writes about a part decides whether it is needed", () => {
  const of = (instructions: string) => headings([{ title: "Intro", instructions }]);
  expect(of("Use no heading for this.")).toEqual([]);
  for (const text of ["Include this part only if I ask.", "Leave this out if there is none.", "Optional. Extra notes."]) {
    expect(of(text)).toEqual([{ heading: "Intro", optional: true }]);
  }
  for (const text of ["Include this part even if it is short.", "Do not skip this part if you can."]) {
    expect(of(text)).toEqual([{ heading: "Intro" }]);
  }
  const edited = [{ title: "Key ideas", instructions: "Give five short bullets." }];
  expect(neededHeadings(edited, isStartingPart("simple-notes"))).toEqual([{ heading: "Key ideas" }]);
});

test("lines under a list, and labels with text after them, are found", () => {
  const text = "Key ideas:\n- a\n- b\nExamples:\n- c\nQuick check:\n1. d";
  expect(checkAnswer(text, needed).missing).toEqual([]);
  expect(missing("Key ideas: x\n\nExamples: y", "Key ideas", "Examples")).toEqual([]);
  expect(missing("## Problem-solving skills\n\nx", "Problem")).toEqual(["Problem"]);
});

test("a blank in a formula counts, and inline code does not", () => {
  expect(checkAnswer("$x = [BLANK: x]$\n\nUse `board[blank]` here.", []).blanks).toEqual(["x"]);
});

test("one heading counts for one part", () => {
  const parts = ["A. Activity", "B. Activity"];
  expect(missing("**Activity**\n\nx", ...parts)).toEqual(["B. Activity"]);
  expect(missing("## 1. Activity\n\nx\n\n## 2. Activity\n\ny", ...parts)).toEqual([]);
  const one = checkAnswer("## Reading: Part two\n\nx", [{ heading: "Reading" }, { heading: "Reading: Part two" }]);
  expect(one).toEqual({ missing: ["Reading"], order: [], blanks: [] });
  const part = checkAnswer("## Part I: Reading\n\nx", [{ heading: "Part I" }, { heading: "Part I: Reading" }]);
  expect(part).toEqual({ missing: ["Part I"], order: [], blanks: [] });
});

test("a blank with a formula or bold text in it counts", () => {
  expect(checkAnswer("[BLANK: value of $R_1$] and [BLANK: **name** here]", []).blanks).toEqual([
    "value of R_1",
    "name here",
  ]);
});

test("a part that has its photo needs no heading and no photo", () => {
  const parts = [{ heading: "Photos" }, { heading: "Notes" }];
  const text = "## Photos\n\n[BLANK: litrato sa setup]\n\n## Notes\n\n[BLANK: photo of the graph]";
  expect(checkAnswer(text, parts, ["Photos"]).blanks).toEqual(["photo of the graph"]);
  expect(checkAnswer("## Notes\n\nx", parts, ["Photos"]).missing).toEqual([]);
  // Also when the parts are one numbered list.
  const list = "1. Photos\n   [BLANK: photo of a]\n2. Notes\n   [BLANK: photo of b]";
  expect(checkAnswer(list, parts, ["Photos"]).blanks).toEqual(["photo of b"]);
});

test("a numbered list is not the parts of a format", () => {
  expect(missing("## Key ideas\n\nx\n\n## References\n\n1. Examples\n2. Book", "Examples", "Key ideas")).toEqual(["Examples"]);
  expect(missing("Intro\n\n1. apples\n2. pears", "Part 1", "Step 2")).toEqual(["Part 1", "Step 2"]);
});

test("a blank in the first row of a table counts", () => {
  expect(checkAnswer("| Name | [BLANK: my name] |\n|---|---|\n| Date | June |", []).blanks).toEqual(["my name"]);
});

test("a long row of dots takes no time", () => {
  const start = performance.now();
  checkAnswer(`a ${".".repeat(190_000)} b`, needed);
  expect(performance.now() - start).toBeLessThan(2000);
});

test("a part the user wrote is needed, also with a common title or another part's heading", () => {
  expect(
    headings([
      { title: "Summary", instructions: "Sum up the results." },
      { title: "Given", instructions: "List what is given." },
      { title: "Body", instructions: "Argue in three paragraphs, with no heading numbers." },
      { title: "Answers", instructions: 'Answer each item under the heading "Questions".' },
    ]),
  ).toEqual([{ heading: "Summary" }, { heading: "Given" }, { heading: "Body" }, { heading: "Answers" }]);
});

test("an edited starting format still has the app's own parts", () => {
  const edited = [{ title: "Body", instructions: "Only answer part A." }];
  expect(neededHeadings(edited, isStartingPart("lab-worksheet"))).toEqual([
    { heading: "Body", optional: true },
  ]);
  // Also when a whole letter was copied to an own format and its words changed there.
  const copy = (kind: string) =>
    starting(kind).map((part) => ({ ...part, instructions: "Keep it short." }));
  for (const kind of ["letter", "client-email"]) {
    expect(headings(copy(kind)).filter(({ optional }) => !optional)).toEqual([]);
  }
  expect(headings(edited)).toEqual([{ heading: "Body" }]);
});

test("a part the user wrote is found by its title", () => {
  expect(headings([{ title: "My part", instructions: "Say it simply." }])).toEqual([
    { heading: "My part" },
  ]);
  expect(headings([{ title: "Lab data", instructions: "Use the heading “Results”." }])).toEqual([
    { heading: "Results" },
  ]);
});

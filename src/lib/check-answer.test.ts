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
      empty: [],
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
  expect(checkAnswer("", [])).toEqual({ noNeeded: true, missing: [], empty: [], order: [], blanks: [] });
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
  expect(checkAnswer("🔑 **Key ideas:** x\n**Examples:** y\n**Quick check:** z", needed)).toEqual({ missing: [], empty: [], order: [], blanks: [] });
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
  expect(checkAnswer("## Results\n\nx", [{ heading: "Results" }, { heading: "Results:" }])).toEqual({ missing: ["Results:"], empty: [], order: [], blanks: [] });
  expect(missing("## Results\n\nx\n\n## Results\n\ny", "Results", "Results")).toEqual([]);
});

test("each photo fills one blank", () => {
  const text = "## Photos\n\n[BLANK: photo of a]\n\n[BLANK: photo of b]";
  expect(checkAnswer(text, [{ heading: "Photos" }], ["Photos"]).blanks).toEqual(["photo of b"]);
});

test("an answer in one code block is read", () => {
  const text = "Here it is:\n\n```markdown\n## Key ideas\n\nx\n\n## Examples\n\n[BLANK: y]\n```";
  expect(checkAnswer(text, [{ heading: "Key ideas" }, { heading: "Examples" }])).toEqual({ missing: [], empty: [], order: [], blanks: ["y"] });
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
  expect(one).toEqual({ missing: ["Reading"], empty: [], order: [], blanks: [] });
  const part = checkAnswer("## Part I: Reading\n\nx", [{ heading: "Part I" }, { heading: "Part I: Reading" }]);
  expect(part).toEqual({ missing: ["Part I"], empty: [], order: [], blanks: [] });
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

const empty = (text: string, ...names: string[]) =>
  checkAnswer(text, names.map((heading) => ({ heading }))).empty;

test("a heading with nothing under it is named", () => {
  expect(empty("## Key ideas\n\n## Examples\n\na\n\n## Quick check", "Key ideas", "Examples", "Quick check")).toEqual(["Key ideas", "Quick check"]);
  expect(empty("## 1. Key Ideas:\n\n---\n\n## Examples ✅\n\n# End\n\nx", "Key ideas", "Examples")).toEqual(["Key ideas", "Examples"]);
  expect(empty("**Key ideas**\n\n**Examples:**\n\na", "Key ideas", "Examples")).toEqual(["Key ideas"]);
  // It is there, so it is not missing too.
  expect(missing("## Key ideas\n\n## Examples\n\na", "Key ideas", "Examples")).toEqual([]);
});

test.each([
  ["a table", "| a |\n|---|\n| b |"],
  ["code", "```\nx\n```"],
  ["a quote", "> x"],
  ["a list", "- x"],
  ["tick boxes", "- [ ] x"],
  ["a blank", "[BLANK: my data]"],
  ["a formula", "$$x = 1$$"],
  ["a smaller heading", "### Step 1"],
  ["a heading of the same size that is no part", "## Step 1\n\nx"],
])("a heading with only %s under it is not empty", (_, under) => {
  expect(empty(`## Procedure\n\n${under}\n\n## Results\n\nx`, "Procedure", "Results")).toEqual([]);
});

test("a heading that says more than its name, or has its photo, is not empty", () => {
  expect(empty("## Problem: late orders\n\n## Checked by: ______\n\n## End\n\nx", "Problem", "Checked by", "End")).toEqual([]);
  expect(empty("**Topic:** Cells\n\n**Checked by:** ______", "Topic", "Checked by")).toEqual([]);
  expect(checkAnswer("## Photos\n\n## Notes\n\nx", [{ heading: "Photos" }, { heading: "Notes" }], ["Photos"]).empty).toEqual([]);
});

test("a part that comes earlier in the format can be in the one above it", () => {
  const text = "**Test**\n\n**Directions:** Choose.\n\n1. x\n\n**Answer key**\n\na";
  expect(empty(text, "Directions", "Test", "Answer key")).toEqual([]);
});

test("a list of the parts at the top is not a set of empty parts", () => {
  const parts = "## Key ideas\n\na\n\n## Examples\n\nb";
  expect(empty(`Key ideas\nExamples\n\n${parts}`, "Key ideas", "Examples")).toEqual([]);
  expect(empty(`1. Key ideas\n2. Examples\n\n${parts}`, "Key ideas", "Examples")).toEqual([]);
});

test.each([
  ["Answers", "Answer key"],
  ["Key to Correction", "Answer key"],
  ["Conclusions", "Conclusion"],
  ["Results summary", "Summary of results"],
  ["5. Worked examples (3)", "Examples"],
  ["Learning Objectives", "Objectives"],
  ["The problem", "Statement of the problem"],
  ["Works cited", "References"],
])("%s is another name for %s", (line, name) => {
  for (const write of [(text: string) => `## ${text}`, (text: string) => `**${text}**`]) {
    const text = `${write("Directions")}\n\nx\n\n${write(line)}`;
    expect(checkAnswer(`${text}\n\ny`, [{ heading: "Directions" }, { heading: name }])).toEqual({
      missing: [],
      empty: [],
      order: [],
      blanks: [],
    });
    // With nothing under it, it is named as it is in the answer.
    expect(empty(text, "Directions", name)).toEqual([line]);
  }
});

test.each([
  ["## Key terms", "Key ideas"],
  ["## Answering tips", "Answer key"],
  ["## Summary of results", "Results"],
  ["## Non-examples", "Examples"],
  ["## Safety procedures", "Procedure"],
  ["## Purpose", "Purpose and references"],
  ["## The", "Theory"],
  ["Answers are below.", "Answer key"],
  ["Answers", "Answer key"],
  // Not written as "Directions" is, so it is in that part.
  ["**Answer**", "Answer key"],
  ["### Answers", "Answer key"],
  ["## Answer", "Answer key"],
  ["## Equity", "Statement of changes in equity"],
  ["## Total", "Check of totals"],
  ["## Answer\n\nB\n\n## Answer\n\nC", "Answer key"],
])("%s is not another name for %s", (line, name) => {
  expect(missing(`## Directions\n\nx\n\n${line}\n\ny`, "Directions", name)).toEqual([name]);
});

test("a heading that fits two parts, or stands elsewhere than the part, is no other name", () => {
  const parts = ["Goals", "Learning goals"];
  expect(missing("## Notes\n\nx\n\n## Objectives\n\ny", "Notes", ...parts)).toEqual(parts);
  // The part it fits is already there.
  expect(missing("## Summary\n\nx\n\n## Final summary\n\ny", "Summary", "Executive summary")).toEqual(["Executive summary"]);
  // The title of the answer.
  for (const title of ["Here it is:\n\n## Analysis", "**Analysis**"]) {
    expect(missing(`${title}\n\n## Facts\n\ny`, "Facts", "Analysis of the case")).toEqual(["Analysis of the case"]);
  }
});

test("labels in bold inside the parts do not decide how the parts are written", () => {
  const text = "## Directions\n\nx\n\n## Test items\n\n**Directions:** a\n\n**Directions:** b\n\nc";
  const parts = ["Directions", "Test items", "Answer key"];
  expect(missing(`${text}\n\n## Answers\n\nd`, ...parts)).toEqual([]);
  expect(missing(`${text}\n\n**Answers**\n\nd`, ...parts)).toEqual(["Answer key"]);
});

test("many headings take no time", () => {
  const lines = Array.from({ length: 30_000 }, (_, i) => `# a${i}`).join("\n");
  const start = performance.now();
  checkAnswer(`${lines}\n# Key ideas\n${"# Answers\n".repeat(15_000)}`, needed);
  expect(performance.now() - start).toBeLessThan(2000);
});

test("in every starting format, a part that is left out is named, and no other heading hides it", () => {
  for (const { kind, sections } of STARTING_FORMATS) {
    const parts = neededHeadings(sections, isStartingPart(kind));
    for (const left of [undefined, ...parts.filter(({ optional }) => !optional)]) {
      const text = parts.filter((part) => part !== left).map(({ heading }) => `## ${heading}\n\nx`);
      expect(checkAnswer(text.join("\n\n"), parts), `${kind}: ${left?.heading}`).toMatchObject({
        missing: left ? [left.heading] : [],
        empty: [],
      });
    }
  }
});

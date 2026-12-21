import { expect, test } from "vitest";
import { answerLabel, isRight, readQuiz } from "./quiz";

const quiz = `# Cells quiz

## Directions
Pick the best answer.

## Test items
**Multiple choice**
1. Which part makes food in a plant cell?
a) Nucleus
b) Chloroplast
c) Cell wall
d) Vacuole
**True or false**
2. All cells have a nucleus.
**Identification**
3. The jelly-like fluid inside the cell.

## Answer key
1. b
2. False
3. Cytoplasm`;

test("reads each item, its choices and its answer", () => {
  const items = readQuiz(quiz);
  expect(items).toHaveLength(3);
  expect(items[0]).toMatchObject({
    kind: "choice",
    question: "Which part makes food in a plant cell?",
  });
  expect(items[0].choices.map((choice) => choice.label)).toEqual(["a", "b", "c", "d"]);
  expect(items[1]).toMatchObject({ kind: "true-false", answer: "False" });
  expect(items[2]).toMatchObject({
    kind: "typed",
    answer: "Cytoplasm",
    choices: [],
  });
});

test("checks a picked choice, true or false, and a typed answer", () => {
  const [choice, trueFalse, typed] = readQuiz(quiz);
  expect(isRight(choice, "b")).toBe(true);
  expect(isRight(choice, "a")).toBe(false);
  expect(isRight(trueFalse, "false")).toBe(true);
  expect(isRight(trueFalse, "true")).toBe(false);
  expect(isRight(typed, "  cytoplasm ")).toBe(true);
  expect(isRight(typed, "")).toBe(false);
  expect(isRight(typed, "nucleus")).toBe(false);
});

test("an answer may give the letter with its text, or the text alone", () => {
  const [item] = readQuiz(quiz.replace("1. b\n", "1. b) Chloroplast\n"));
  expect(answerLabel(item)).toBe("b");
  const [byText] = readQuiz(quiz.replace("1. b\n", "1. Chloroplast\n"));
  expect(answerLabel(byText)).toBe("b");
});

test("groups that each start at 1 are matched to the answers in order", () => {
  const items = readQuiz(
    "## Test items\n1. Two plus two?\n1. The sky is blue.\n## Answer key\n1. 4\n1. True",
  );
  expect(items.map((item) => item.answer)).toEqual(["4", "True"]);
});

test("a work with no answer key gives nothing to answer", () => {
  expect(readQuiz("1. A question\n2. Another")).toEqual([]);
});

test("bold and decorated headings and bold item lines are read", () => {
  const items = readQuiz(
    "**Test items**\n**1.** Which makes food?\na) Nucleus\nb) Chloroplast\n**2. Cells are alive.**\n### 🔑 **Answer Key:**\n1. b\n2. T",
  );
  expect(items.map((item) => [item.number, item.kind, item.choices.length])).toEqual([
    [1, "choice", 2],
    [2, "true-false", 0],
  ]);
  expect(isRight(items[1], "true")).toBe(true);
  expect(isRight(items[1], "false")).toBe(false);
});

test("numbered directions and lettered group headings are not items or choices", () => {
  const items = readQuiz(
    [
      "## Directions",
      "1. For items 1 to 2, pick the best answer.",
      "## Test items",
      "A. Multiple choice",
      "1. Which makes food?",
      "a) Nucleus",
      "b) Chloroplast",
      "B. True or false",
      "2. Cells are alive.",
      "C. Identification",
      "3. The cell's outer layer.",
      "## Answer key",
      "1. b",
      "2. Mali",
      "3. Cell membrane",
    ].join("\n"),
  );
  expect(items.map((item) => item.choices.length)).toEqual([2, 0, 0]);
  expect(items.map((item) => item.kind)).toEqual(["choice", "true-false", "typed"]);
  expect(isRight(items[1], "false")).toBe(true);
});

test("an answer that starts with A is text, not the letter a", () => {
  const [item] = readQuiz(
    "## Test items\n1. Which is inside?\na) A cell wall\nb) Water\nc) A nucleus\n## Answer key\n1. A nucleus",
  );
  expect(answerLabel(item)).toBe("c");
});

test("an answer key that starts again at 1 is used only when it fits in order", () => {
  const quiz = "## Test items\n1. One?\n2. Two?\n3. Three?\n## Answer key\n1. Uno\n1. Dos\n2. Tres";
  expect(readQuiz(quiz).map((item) => item.answer)).toEqual(["Uno", "Dos", "Tres"]);
  expect(readQuiz(quiz.replace("\n2. Tres", ""))).toEqual([]);
});

test("a formula on its own lines stays with its item, and choices may follow it", () => {
  const [item] = readQuiz(
    "## Test items\n1. Solve for x.\n$$\nx^2 = 4\n$$\na) 2\nb) 3\n## Answer key\n1. a",
  );
  expect(item.question).toBe("Solve for x.\n$$\nx^2 = 4\n$$");
  expect(item.kind).toBe("choice");
  expect(item.choices.map(({ text }) => text)).toEqual(["2", "3"]);
});

test("a $$ that never closes is plain text, and the items after it are still read", () => {
  const items = readQuiz(
    "## Test items\n1. Pens cost\n$$5 each.\n2. Cells are alive.\n## Answer key\n1. Five\n2. True",
  );
  expect(items.map((item) => item.question)).toEqual(["Pens cost", "Cells are alive."]);
});

test("an answer given as a choice's words still matches when a formula sits under it", () => {
  const [item] = readQuiz(
    "## Test items\n1. Which is energy?\na) Mass\n$$\nm\n$$\nb) Work\n## Answer key\n1. Mass",
  );
  expect(item.choices[0].text).toBe("Mass\n$$\nm\n$$");
  expect(answerLabel(item)).toBe("a");
});

test("a typed number, sign or formula must match, not only its letters and digits", () => {
  const typed = (answer: string) => ({
    number: 1,
    question: "Q",
    choices: [],
    kind: "typed" as const,
    answer,
  });
  expect(isRight(typed("-5"), "5")).toBe(false);
  expect(isRight(typed("-5"), " -5 ")).toBe(true);
  expect(isRight(typed("$-5$"), "-5")).toBe(true);
  expect(isRight(typed("(2, 3)"), "(9, 9)")).toBe(false);
  expect(isRight(typed("(2, 3)"), "(2,3)")).toBe(true);
  expect(isRight(typed("x + 1"), "x-1")).toBe(false);
  expect(isRight(typed("x + 1"), "X+1")).toBe(true);
  expect(isRight(typed("2x(x+1)"), "2x(x+2)")).toBe(false);
  expect(isRight(typed("12 (twelve)"), "12")).toBe(true);
  expect(isRight(typed("2 (x+1)"), "2")).toBe(false);
  expect(isRight(typed("1,000 km"), "1000km")).toBe(true);
  expect(isRight(typed("5 m"), "5m.")).toBe(true);
  expect(isRight(typed("and/or"), "And/Or")).toBe(true);
  expect(isRight(typed("I/O"), "i/o")).toBe(true);
  expect(isRight(typed("-5 cm"), "5 cm")).toBe(false);
  expect(isRight(typed("F = ma"), "F - ma")).toBe(false);
  // A formula only in a note at the end does not make the answer a formula.
  expect(isRight(typed("Force (F = ma)"), "force")).toBe(true);
  expect(isRight(typed("Newton's 2nd law"), "Newton’s 2nd law")).toBe(true);
  expect(isRight(typed("Newton's 2nd law"), "Newtons 2nd law")).toBe(true);
  // A prime or a foot mark counts, and so does a decimal point.
  expect(isRight(typed("f'(x) = 2x"), "f(x) = 2x")).toBe(false);
  expect(isRight(typed("f'(x) = 2x"), "f’(x)=2x")).toBe(true);
  expect(isRight(typed("5'3"), "53")).toBe(false);
  expect(isRight(typed("3.5"), "35")).toBe(false);
  // A word with a number in it is still a word.
  expect(isRight(typed("Vitamin B-12"), "vitamin b12")).toBe(true);
  expect(isRight(typed("COVID-19"), "COVID 19")).toBe(true);
  expect(isRight(typed("3-D"), "3D")).toBe(true);
  // Words still match loosely: case, end marks and a note in brackets do not count.
  expect(isRight(typed("Mitochondria (powerhouse of the cell)"), "mitochondria.")).toBe(true);
  expect(isRight(typed("Self-esteem"), "self esteem")).toBe(true);
});

test("an answer that only starts with T or F is typed, not true or false", () => {
  const kinds = (answer: string) => readQuiz(quiz.replace("3. Cytoplasm", `3. ${answer}`))[2].kind;
  expect(kinds("t-test")).toBe("typed");
  expect(kinds("T cell")).toBe("typed");
  expect(kinds("F-statistic")).toBe("typed");
  expect(kinds("T")).toBe("true-false");
  expect(kinds("F.")).toBe("true-false");
  expect(kinds("Mali")).toBe("true-false");
  expect(kinds("True, all of them")).toBe("true-false");
  expect(kinds("F – cytoplasm is not rigid")).toBe("true-false");
  expect(kinds("T because all cells have one")).toBe("true-false");
  expect(kinds("T since all cells have one")).toBe("true-false");
  expect(kinds("F as mitochondria make energy")).toBe("true-false");
  expect(kinds("F— the cytoplasm is not rigid")).toBe("true-false");
  expect(kinds("T(because all cells have one)")).toBe("true-false");
  expect(kinds("f(x) = x^2")).toBe("typed");
  expect(kinds("T(n) = 2n")).toBe("typed");
  expect(kinds("F. Scott Fitzgerald")).toBe("typed");
  expect(kinds("T. rex")).toBe("typed");
});

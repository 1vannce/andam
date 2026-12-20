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

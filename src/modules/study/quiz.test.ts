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

test("a formula written as code is read as one without the marks of the code", () => {
  const [solve, speed] = readQuiz(
    "## Test items\n1. Solve for x.\n\n```latex\n$$\nx^2 = 4\n$$\n```\n\na) `$2$`\nb) `$3$`\n2. Speed?\n## Answer key\n1. a\n2. `$v = d/t$`",
  );
  expect(solve.question).toBe("Solve for x.\n$$x^2 = 4$$");
  expect(solve.choices.map(({ text }) => text)).toEqual(["$2$", "$3$"]);
  expect(speed.answer).toBe("$v = d/t$");
  expect(isRight(speed, "v = d/t")).toBe(true);
});

test("a quiz in one code block is read with its formulas, and other code stays as typed", () => {
  const items = readQuiz(
    "```markdown\n## Test items\n1. What does this print?\n\n```bash\necho $A\n```\n2. Speed?\n\n```latex\n$$v$$\n```\n3. Type `$HOME`\n## Answer key\n1. `$x$`2\n2. `$v = d/t$`\n3. it\n```",
  );
  expect(items.map(({ question }) => question)).toEqual([
    "What does this print?",
    "Speed?\n$$v$$",
    "Type `$HOME`",
  ]);
  expect(items.map(({ answer }) => answer)).toEqual(["`$x$`2", "$v = d/t$", "it"]);
});

test.each([
  ["a quoted block", "> ```\n> x\n> ```"],
  ["an example of Markdown", "```md\n# Title\n```\n\n```latex\n$$v$$\n```"],
  ["a very long block", "```\n" + "\n".repeat(130_000) + "```"],
])("%s in an item does not hide the formulas after it", (_, block) => {
  const items = readQuiz(
    "## Test items\n1. Read.\n\n" + block + "\n2. Speed?\n## Answer key\n1. it\n2. `$v$`",
  );
  expect(items.map(({ answer }) => answer)).toEqual(["it", "$v$"]);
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
  expect(kinds("f (x) = x^2")).toBe("typed");
  expect(kinds("T (n) = 2n")).toBe("typed");
  expect(kinds("T (because all cells have one)")).toBe("true-false");
  expect(kinds("F. Scott Fitzgerald")).toBe("typed");
  expect(kinds("T. rex")).toBe("typed");
});

// Typed answers: the answer key, what the user typed, and whether it is right.
const TYPED: [key: string, typed: string, right: boolean][] = [
  // Capitals, extra spaces and a dot at the end do not count.
  ["Cytoplasm", "  cytoplasm ", true],
  ["Cytoplasm", "nucleus", false],
  ["Cytoplasm", "", false],
  ["Cytoplasm", "...", false],
  ["“Cells”", "cells", true],
  ["I/O", "i/o", true],
  // Hyphens inside a name.
  ["Self-esteem", "self esteem", true],
  ["Vitamin B-12", "vitamin b12", true],
  ["COVID-19", "COVID 19", true],
  ["COVID–19", "covid-19", true],
  ["3-D", "3D", true],
  ["X-ray", "xray", true],
  // Apostrophes and primes.
  ["Newton's 2nd law", "Newton’s 2nd law", true],
  ["Newton's 2nd law", "Newtons 2nd law", true],
  ["f'(x) = 2x", "f(x) = 2x", false],
  ["f'(x) = 2x", "f’(x)=2x", true],
  ["f''(x)", "f”(x)", true],
  ["f''(x)", "f'(x)", false],
  ["5'3", "53", false],
  ["5'3\"", "5’3”", true],
  // Brackets and what they hold count.
  ["Iron (II)", "Iron (III)", false],
  ["2 (x+1)", "2", false],
  ["2x(x+1)", "2x(x+2)", false],
  ["(2, 3)", "(9, 9)", false],
  ["(2, 3)", "(2,3)", true],
  ["(2, -3)", "(2 - 3)", false],
  ["sin (pi)", "sin(pi)", true],
  // Minus signs and operators.
  ["5", "-5", false],
  ["-5", "5", false],
  ["-5", " -5 ", true],
  ["-5", "−5", true],
  ["$-5$", "-5", true],
  ["-5 cm", "5 cm", false],
  ["x + 1", "x-1", false],
  ["x + 1", "X+1", true],
  ["x - 1", "x-1", true],
  ["x - 1", "x1", false],
  ["x-y", "xy", false],
  ["F = ma", "F - ma", false],
  ["F = ma", "f=ma", true],
  ["m/s", "ms", false],
  ["√2", "2", false],
  ["10^2", "102", false],
  // Numbers: commas, decimal points, ratios and lists.
  ["1,000 km", "1000km", true],
  ["1,234,567", "1234567", true],
  ["5 m", "5m.", true],
  ["3.5", "35", false],
  ["1. 5", "15", false],
  ["1, 2, 3", "123", false],
  ["1, 2, 3", "1,2,3", true],
  ["100, 200", "100,200", true],
  ["3:1", "31", false],
  ["3:1", "3 : 1", true],
  // Decided: the same number written another way is right.
  ["0.50", "0.5", true],
  ["5.00", "5", true],
  ["0.5", ".5", true],
  ["0.50", "0.05", false],
  ["1.050", "1.05", true],
  ["100.0", "10", false],
  ["100", "1", false],
  ["1/2", "½", true],
  ["1 1/2", "1½", true],
  ["11/2", "1½", false],
  // Decided: a factorial is not the number alone.
  ["n!", "n", false],
  ["n!", "N!", true],
  ["5!", "5", false],
  // A hyphen is a minus sign, unless it has the shape of a name.
  ["2-x", "2x", false],
  ["x-1", "x1", false],
  ["n-1", "n1", false],
  ["y = 3-x", "y = 3x", false],
  ["x-sin(x)", "x sin(x)", false],
  ["sin-1", "sin1", false],
  // A space between letters counts. One next to a number, operator or bracket does not.
  ["not able", "notable", false],
  ["Cell membrane", "cellmembrane", false],
  ["9.8 m/s^2", "9.8m/s ^ 2", true],
  // Zeros at the end go only in a number with one decimal point.
  ["2.0.1", "2.1", false],
  ["1.0.0", "1", false],
  ["1.0.0", "1.0.0", true],
  // Decided: a number, not a version or a section.
  ["1.10", "1.1", true],
  // A list keeps its commas.
  ["100, 200", "100200", false],
  ["(2,500)", "(2500)", false],
  ["(2,500)", "(2, 500)", true],
  ["(2, x)", "(2x)", false],
  ["x = 2, y = 3", "x=2,y=3", true],
  ["a, b", "ab", false],
  // A prime after a function's name.
  ["sin'(x)", "sin(x)", false],
  ["sin''(x)", "sin'(x)", false],
  ["sin' (x)", "sin (x)", false],
  ["f'g", "fg", false],
  // Brackets after a word or a function count too.
  ["Iron (III)", "Iron", false],
  ["Iron (III)", "iron(iii)", true],
  ["Copper (I)", "copper", false],
  ["sin (x)", "sin", false],
  ["2 (log x)", "2", false],
  ["pi (r+1)", "pi", false],
  ["theta (r + 1)", "theta", false],
  // "/" and ":" count.
  ["AB:CD", "ABCD", false],
  ["AB:CD", "AB CD", false],
  ["AB/CD", "ABCD", false],
  ["AB/CD", "AB CD", false],
  ["km/h", "km h", false],
  // Marks around words, and the same marks as operators.
  ["*Homo sapiens*", "Homo sapiens", true],
  ["The *Homo sapiens* species", "the homo sapiens species", true],
  ["'cell'", "cell", true],
  ["‘Noli Me Tangere’", "Noli Me Tangere", true],
  ["'Newton's law'", "Newton's law", true],
  ["2*3*4", "234", false],
  ["2 * 3 * 4", "2*3*4", true],
  ["f' + g'", "f + g", false],
  // LaTeX braces around a power or an index.
  ["$x^{2}$", "x^2", true],
  ["$10^{-3}$", "10^-3", true],
  ["10^(-3)", "10^-3", true],
  ["$x^{2n}$", "x^(2n)", true],
  ["$x^{2n}$", "$x^{2}n$", false],
  ["$v_{max}$", "v_max", true],
  ["$x^{2}y$", "x^2y", true],
  // Percent and degree signs.
  ["50%", "50", false],
  ["50%", "50 %", true],
  ["30°", "30", false],
  ["100 °C", "100°c", true],
  // The second review.
  ["180(N-2)", "180(N2)", false],
  ["180(N-2)", "180(n - 2)", true],
  ["Point (1,2)", "point", false],
  ["Point (1,2)", "point(1, 2)", true],
  ["y'dx", "ydx", false],
  ["2, -3", "2 -3", false],
  ["2, -3", "2,-3", true],
  ["Wi-Fi", "wifi", true],
  ["Wi-Fi", "wi fi", true],
  ["co-op", "coop", true],
  ["Wi-Fi", "wife", false],
  ["2ab-cd", "2abcd", false],
  ["N-2x", "N2x", false],
  ["a-b", "ab", false],
  ["A-B", "AB", false],
  ["10-12", "1012", false],
  ["B-12 + C", "B12 + C", false],
  ["2x-3", "2x3", false],
  ["**Cell**", "cell", true],
  ["$F = ma$", "F=ma", true],
  ["$50", "50", false],
  ["1,000 km", "100 km", false],
  ["1.5.2", "1.52", false],
  ["cell.", "cell", true],
  // The third review.
  ["AB-CD", "ABCD", false],
  ["AB-CD", "AB CD", false],
  ["MR-MC", "mrmc", false],
  ["180-A", "180A", false],
  ["2-X", "2X", false],
  ["Self-Esteem", "self esteem", true],
  ["$5-$10", "5-10", false],
  ["$5/$10", "5/10", false],
  ["$5-$10", "$5 - $10", true],
  ["$x$ and $y$", "x and y", true],
  ["2^½", "2^1/2", false],
  ["2^½", "2^(1/2)", true],
  ["2^-½", "2^-1/2", false],
  ["1/½", "1/1/2", false],
  ["½^2", "1/2^2", false],
  ["$2^{½}$", "2^(1/2)", true],
  // A key of plain words, with no number or math sign: a note of words may be left out, and
  // commas, dots, "!" and hyphens in words are formatting.
  ["Red, white and blue.", "red white and blue", true],
  ["A, B, and C", "a b and c", true],
  ["Eureka!", "eureka", true],
  ["U.S.A.", "USA", true],
  ["Mitochondria (powerhouse of the cell)", "mitochondria.", true],
  ["e-mail", "email", true],
  ["Dr. Jose Rizal", "dr jose rizal", true],
  ["Photosynthesis (light-dependent)", "photosynthesis", true],
  ["Wi-Fi (wireless)", "wifi", true],
  ["x-ray", "xray", true],
  ["Mitochondria (powerhouse of the cell)", "mitochondria (powerhouse of the cell)", true],
  ["Red, blue (two colors)", "red blue", true],
  ["Vitamin C (ascorbic acid)", "vitamin c", true],
  ["Vitamin C (ascorbic acid)", "vitamin", false],
  ["Hello, world!", "hello world", true],
  ["Ph.D.", "PhD", true],
  ["Mother-in-law", "mother in law", true],
  // Any other key keeps the strict rule, and so does what only looks like words.
  ["Mitochondria (powerhouse of the cell)", "powerhouse of the cell", false],
  ["Mitochondria", "mitochondria (the nucleus)", false],
  ["Point (x, y)", "point", false],
  ["(x, y)", "(x y)", false],
  ["x (the unknown)", "x", false],
  ["log (base ten)", "log", false],
  ["sin (theta)", "sin", false],
  ["Iron (iii)", "iron", false],
  ["AB (CD)", "ab", false],
  ["Red, white and blue", "redwhite and blue", false],
  ["Red, white and blue", "red, blue and white", false],
  ["x!", "x", false],
  ["f', g'", "f' g'", false],
  ["$a, b$", "a b", false],
  ["x-y", "x y", false],
  ["F-ma", "Fma", false],
  ["x-sin x", "x sin x", false],
  ["mass - energy", "mass energy", false],
  ["ABCD", "ab-cd", false],
  ["B-12, C", "B-12 C", false],
  ["Red, 2 blue", "red 2 blue", false],
  // The fourth review.
  ["Vf-Vi", "VfVi", false],
  ["Vf-Vi", "Vf Vi", false],
  ["ab-cd", "abcd", false],
  ["mgh-Fd", "mgh Fd", false],
  ["mgh-Fd", "mghFd", false],
  ["Vf-2", "Vf2", false],
  ["VfVi", "Vf-Vi", false],
  ["PoVo-PfVf", "PoVo PfVf", false],
  ["check-up", "checkup", true],
  ["Sci-fi", "sci fi", true],
  ["T-cell", "t cell", true],
  ["Well-being", "wellbeing", true],
  ["Fruit (e.g. mango)", "fruit", true],
  ["Imaging (i.e. an x-ray)", "imaging", true],
  ["Inertia (it doesn't move)", "inertia", true],
  ["Speed (the x value)", "speed", false],
  ["**Newton's 2nd law.**", "newton's 2nd law", true],
  ["“World War 2.”", "world war 2", true],
  ["$x = 5.$", "x=5", true],
  ["*Cell*.", "cell", true],
  // Strict on purpose: right to a person, but the rule that let them pass also let wrong
  // answers pass. Only clear formatting is left out.
  ["and/or", "and or", false],
  ["Students' rights", "students rights", false],
  ["12 (twelve)", "12", false],
  ["12", "12 (twelve)", false],
  ["Force (F = ma)", "force", false],
  ["Force (F).", "force", false],
  ["No. 5", "no.5", false],
  ["7:30 a.m.", "7:30 AM", false],
  ["1, 2, 3", "1 2 3", false],
  ["December 25, 1990", "december 25 1990", false],
  ["$1,000.00", "1000", false],
  ["10-year plan", "10 year plan", false],
  ["Water (H2O)", "water", false],
  // A compound typed with no subscripts.
  ["$H_2O$", "H2O", true],
  ["H₂O", "h2o", true],
  ["H2O", "H₂O", true],
  ["$\\text{CO}_2$", "CO", false],
  ["\\ce{C6H12O6}", "C6H12O6", true],
  ["$\\mathrm{Ca(OH)_2}$", "Ca(OH)2", true],
  ["$O_2$", "O2", true],
  ["CO₂", "Co2", false],
  ["CO₂", "CO3", false],
  ["CO₂", "2CO", false],
  ["$H_2O$", "H^2O", false],
  ["$SO_4^{2-}$", "SO4^2-", true],
  ["$SO_4^{2-}$", "SO42-", false],
  // Variables, not compounds.
  ["$x_2$", "x2", false],
  ["$V_1$", "V1", false],
  ["Force (F = m + a)", "force", false],
  ["Sodium ion (Na+)", "sodium ion", false],
  ["12 (a dozen)", "12", false],
  ["Ratio: 3:1", "ratio 3:1", false],
  ["50%", "50 percent", false],
  ["30°", "30 degrees", false],
  // An answer that is only a mark.
  ["%", "%", true],
  ["%", "$", false],
];

test.each(TYPED)("the key %j and the typed answer %j: %s", (answer, given, right) => {
  expect(isRight({ number: 1, question: "", choices: [], kind: "typed", answer }, given)).toBe(
    right,
  );
});

test("an answer key that gives a choice's words picks the choice closest to them", () => {
  const pick = (choices: string[], answer: string) =>
    answerLabel({
      number: 1,
      question: "",
      choices: choices.map((text, i) => ({ label: "abcd"[i], text })),
      kind: "choice",
      answer,
    });
  expect(pick(["5", "-5"], "-5")).toBe("b");
  expect(pick(["Iron", "Iron (II)"], "Iron (II)")).toBe("b");
  expect(pick(["2-x", "2x"], "2x")).toBe("b");
  expect(pick(["Iron", "Copper (Cu)"], "copper")).toBe("b");
  // Only the choice may have a note the key leaves out. The key counts as written.
  expect(pick(["f(3)", "f(4)"], "f(2)")).toBeUndefined();
  expect(pick(["Iron (II)", "Copper (I)"], "Iron (III)")).toBeUndefined();
  expect(pick(["2(x+1)", "3(x+1)"], "2(x-1)")).toBeUndefined();
  expect(pick(["Iron (II)", "Iron (III)"], "Iron")).toBeUndefined();
  // A key may add a short form, unless brackets are what tells the choices apart.
  expect(pick(["Oxygen", "Carbon dioxide"], "Carbon dioxide (CO2)")).toBe("b");
  expect(pick(["Ribonucleic acid", "Deoxyribonucleic acid"], "Deoxyribonucleic acid (DNA).")).toBe("b");
  expect(pick(["Iron (II)", "Iron (III)"], "Iron (III)")).toBe("b");
  expect(pick(["Iron (II)", "Iron (III)"], "Iron (IV)")).toBeUndefined();
  expect(pick(["Iron", "Iron (II)"], "Iron (III)")).toBeUndefined();
});

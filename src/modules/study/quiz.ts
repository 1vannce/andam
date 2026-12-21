// Reads a saved quiz made with the "Quiz with answer key" format: numbered items, the
// choices of a multiple choice item on their own lines as a) to d), then an "Answer
// key" heading with one numbered answer a line. Items with no answer are left out.
export type QuizItem = {
  // The item's own number in the saved text.
  number: number;
  question: string;
  // Multiple choice: "a" to "d" and their text. Empty for other items.
  choices: { label: string; text: string }[];
  kind: "choice" | "true-false" | "typed";
  answer: string;
};

// Bold marks come off before a line is read, so "**1.** A question" is an item too.
const unbold = (line: string) => line.replace(/\*\*|__/g, "").trim();
const ITEM = /^(?:[-*+]\s+)?(\d+)[.)]\s+(.+)$/;
const CHOICE = /^(?:[-*+]\s+)?\(?([a-d])[.)]\s+(.+)$/i;
// "True", "Mali", "T", "F.", "F - the reason" or "T since ...", but not an answer that only
// starts with T or F, such as "t-test" or "T cell".
const REASON = "(?:[-–—(]|(?:because|since|as|kay|kasi|dahil)\\b)";
const TRUE_FALSE = new RegExp(
  `^(?:(?:true|false|tama|mali)\\b|[tf](?:$|[.,:;)—–(]|\\s+${REASON}))`,
  "i",
);

// A heading such as "## Answer key", "**Answer Key:**" or "### 🔑 Answer key".
const headingText = (line: string) =>
  unbold(line)
    .replace(/^#{1,6}\s*/, "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/[:.]\s*$/, "")
    .trim()
    .toLowerCase();

// The line where a formula that starts on line `at` with $$ closes. -1 when it does not
// start there, or does not close before the next item or choice, such as "$$5 each".
function formulaEnd(lines: string[], at: number): number {
  const first = lines[at].trim();
  if (!first.startsWith("$$")) return -1;
  if (first.slice(2).includes("$$")) return at;
  for (let next = at + 1; next < lines.length; next++) {
    const line = unbold(lines[next]);
    if (ITEM.test(line) || CHOICE.test(line)) return -1;
    if (line.includes("$$")) return next;
  }
  return -1;
}

export function readQuiz(text: string): QuizItem[] {
  const lines = text.split(/\r?\n/);
  const keyAt = lines.findIndex((line) => headingText(line) === "answer key");
  if (keyAt < 0) return [];
  // Numbered lines in the directions are not items, so reading starts at the items.
  const itemsAt = lines.slice(0, keyAt).findIndex((line) => headingText(line) === "test items");

  const items: { number: number; question: string; choices: QuizItem["choices"] }[] = [];
  // Choices belong to the item just above them, until another kind of line comes.
  let takingChoices = false;
  const body = lines.slice(itemsAt + 1, keyAt);
  for (let at = 0; at < body.length; at++) {
    const line = unbold(body[at]);
    if (!line) continue;
    const last = items.at(-1);
    // A formula on lines of its own, as in "$$\nE = mc^2\n$$", belongs to the item or
    // choice just above it, and choices may still follow.
    const end = last ? formulaEnd(body, at) : -1;
    if (last && end >= 0) {
      const formula = body
        .slice(at, end + 1)
        .map((part) => part.trim())
        .join("\n");
      const choice = last.choices.at(-1);
      if (choice) choice.text += `\n${formula}`;
      else last.question += `\n${formula}`;
      at = end;
      continue;
    }
    const choice = line.match(CHOICE);
    // Only the next letter is a choice, so a heading like "B. True or false" is not.
    if (
      choice &&
      last &&
      takingChoices &&
      choice[1].toLowerCase() === "abcd"[last.choices.length]
    ) {
      last.choices.push({ label: choice[1].toLowerCase(), text: choice[2].trim() });
      continue;
    }
    const item = line.match(ITEM);
    if (item) {
      items.push({ number: Number(item[1]), question: item[2].trim(), choices: [] });
      takingChoices = true;
    } else {
      takingChoices = false;
    }
  }

  const answers: { number: number; text: string }[] = [];
  for (const raw of lines.slice(keyAt + 1)) {
    const answer = unbold(raw).match(ITEM);
    if (answer) answers.push({ number: Number(answer[1]), text: answer[2].trim() });
  }

  // Answers go by number when every number is used once. When groups each start
  // again at 1, they go in order, but only if there is one answer for each item.
  const unique = (numbers: number[]) => new Set(numbers).size === numbers.length;
  const byNumber =
    unique(items.map(({ number }) => number)) && unique(answers.map(({ number }) => number));
  if (!byNumber && answers.length !== items.length) return [];
  return items.flatMap((item, i) => {
    const answer = byNumber
      ? answers.find(({ number }) => number === item.number)?.text
      : answers[i].text;
    if (!answer) return [];
    const kind: QuizItem["kind"] =
      item.choices.length >= 2 ? "choice" : TRUE_FALSE.test(answer) ? "true-false" : "typed";
    return [{ ...item, kind, answer }];
  });
}

// The letter of a multiple choice answer, such as "b" from "b) Photosynthesis", or the
// choice whose text the answer gives.
export function answerLabel(item: QuizItem): string | undefined {
  const said = normalize(item.answer);
  // A choice's own words, without a formula on lines of its own under it.
  const own = (text: string) => normalize(text.split("\n")[0]);
  const byText = item.choices.find(({ text }) => normalize(text) === said || own(text) === said);
  if (byText) return byText.label;
  const letter = item.answer.match(/^\(?([a-d])(?:[.)]\s*(.*)|\s+(.*)|)$/i);
  if (!letter) return undefined;
  const label = letter[1].toLowerCase();
  const rest = letter[2] ?? letter[3];
  // "b" and "b) Chloroplast" give b. "A nucleus" is text, not the letter a.
  if (letter[3] !== undefined) {
    const choice = item.choices.find((c) => c.label === label);
    const given = normalize(rest ?? "");
    return choice && (normalize(choice.text) === given || own(choice.text) === given)
      ? label
      : undefined;
  }
  return label;
}

// "Newton's" and "Newton’s" are one word, but the mark in "f'(x)" or "5'3" counts.
const withoutApostrophes = (text: string) =>
  text.replace(/[’‘`]/g, "'").replace(/(?<=\p{L})'(?=\p{L})/gu, "");

export const normalize = (text: string) =>
  withoutApostrophes(text)
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const isTrue = (answer: string) => /^(true|t|tama)\b/i.test(answer.trim());

const endDot = (text: string) => text.trim().replace(/\.+$/, "").trim();

// A note in words in brackets at the end, as in "12 (twelve)" or "Force (F = ma)".
// "2 (x+1)" has no note: the brackets are part of it.
const NOTE = /\s+\([^()]*\p{L}{2}[^()]*\)$/u;

// A sign, a decimal point, a minus before a number, a foot or prime mark, or a number in
// brackets, as in "-5", "3.5", "x + 1", "5'3" or "(2, 3)".
const SIGNS = /[+=^<>*/]|[-−–]\s*\d|\d\s*[.,:]\s*\d|\d['’]|\([^()]*\d[^()]*\)/;

// A number or formula: signs and no word of two letters or more, once a note is left out.
// "COVID-19", "3-D" and "Vitamin B-12" are words.
const isMath = (text: string) => {
  const plain = endDot(text).replace(NOTE, "").replace(/\$/g, "");
  return SIGNS.test(plain) && !/\p{L}{2}/u.test(plain);
};

// A number or formula counts in full. Only case, spaces, a full stop at the end, $ signs,
// commas between thousands and a note at the end do not count.
const exact = (text: string) =>
  endDot(
    endDot(withoutApostrophes(text).toLowerCase().replace(/\$/g, "").replace(/[−–]/g, "-"))
      .replace(NOTE, "")
      .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
      .replace(/\s*([^\p{L}\p{N}\s])\s*/gu, "$1")
      .replace(/(\p{N})\s+(?=\p{L})/gu, "$1")
      .replace(/\s+/g, " "),
  );

// Whether what the user picked or typed is right. A true or false pick is "true" or "false".
export function isRight(item: QuizItem, given: string): boolean {
  if (!given.trim()) return false;
  if (item.kind === "choice") return given === answerLabel(item);
  if (item.kind === "true-false") return isTrue(item.answer) === (given === "true");
  if (isMath(item.answer) || isMath(given)) return exact(given) === exact(item.answer);
  // Words: spaces and marks do not count, so "COVID 19" is "COVID-19".
  const loose = (text: string) => normalize(text).replace(/\s+/g, "");
  return loose(given) === loose(item.answer);
}

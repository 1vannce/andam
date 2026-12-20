// Reads a saved quiz made with the "Quiz with answer key" format: numbered items, the
// choices of a multiple choice item on their own lines as a) to d), then an "Answer
// key" heading with one numbered answer a line. Items with no answer are left out.
export type QuizItem = {
  question: string;
  // Multiple choice: "a" to "d" and their text. Empty for other items.
  choices: { label: string; text: string }[];
  kind: "choice" | "true-false" | "typed";
  answer: string;
};

const clean = (text: string) => text.replace(/\*\*|__/g, "").trim();
const ITEM = /^\s*(?:[-*+]\s+)?(\d+)[.)]\s+(.+)$/;
const CHOICE = /^\s*(?:[-*+]\s+)?\(?([a-d])[.)]\s+(.+)$/i;
const KEY = /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?answer key(?:\*\*|__)?:?\s*$/i;

export function readQuiz(text: string): QuizItem[] {
  const lines = text.split(/\r?\n/);
  const keyAt = lines.findIndex((line) => KEY.test(line));
  if (keyAt < 0) return [];

  const items: {
    number: number;
    question: string;
    choices: QuizItem["choices"];
  }[] = [];
  for (const line of lines.slice(0, keyAt)) {
    const choice = line.match(CHOICE);
    const last = items.at(-1);
    if (choice && last) {
      last.choices.push({
        label: choice[1].toLowerCase(),
        text: clean(choice[2]),
      });
      continue;
    }
    const item = line.match(ITEM);
    if (item)
      items.push({
        number: Number(item[1]),
        question: clean(item[2]),
        choices: [],
      });
  }

  const answers: { number: number; text: string }[] = [];
  for (const line of lines.slice(keyAt + 1)) {
    const answer = line.match(ITEM);
    if (answer) answers.push({ number: Number(answer[1]), text: clean(answer[2]) });
  }

  // Groups that each start again at 1 are paired with the answers in order.
  const numbers = items.map(({ number }) => number);
  const byOrder = new Set(numbers).size < numbers.length && answers.length === items.length;
  return items.flatMap((item, i) => {
    const answer = byOrder
      ? answers[i]?.text
      : answers.find(({ number }) => number === item.number)?.text;
    if (!answer) return [];
    const kind: QuizItem["kind"] =
      item.choices.length >= 2
        ? "choice"
        : /^(true|false)\b/i.test(answer)
          ? "true-false"
          : "typed";
    return [{ question: item.question, choices: item.choices, kind, answer }];
  });
}

// The letter of a multiple choice answer, such as "b" from "b) Photosynthesis", or the
// choice whose text the answer gives.
export function answerLabel(item: QuizItem): string | undefined {
  const letter = item.answer.match(/^\(?([a-d])\b(?:[.)]|$|\s)/i);
  if (letter) return letter[1].toLowerCase();
  const said = normalize(item.answer);
  return item.choices.find(({ text }) => normalize(text) === said)?.label;
}

export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// Whether what the user picked or typed is right.
export function isRight(item: QuizItem, given: string): boolean {
  if (!given.trim()) return false;
  if (item.kind === "choice") return given === answerLabel(item);
  if (item.kind === "true-false") return item.answer.toLowerCase().startsWith(given);
  return normalize(given) === normalize(item.answer);
}

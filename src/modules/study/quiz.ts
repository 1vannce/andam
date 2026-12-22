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
// "True", "Mali", "T", "F.", "F - the reason", "T (because ...)" or "T since ...", but not
// an answer that only starts with T or F, such as "t-test", "T cell", "f (x) = x^2" or
// "T. rex". A "(" or "." counts only before a reason or nothing.
const WHY = "(?:because|since|as|kay|kasi|dahil)\\b";
const AFTER_T_OR_F = `$|[,:;)—–]|[.(]\\s*(?:$|${WHY})|\\s+(?:[-–—]|\\(\\s*${WHY}|${WHY})`;
const TRUE_FALSE = new RegExp(`^(?:(?:true|false|tama|mali)\\b|[tf](?:${AFTER_T_OR_F}))`, "i");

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
  // A choice's own words may come without a formula on lines of its own under it.
  const gives = (text: string, answer: string, same: Same) =>
    same(text, answer) || same(text.split("\n")[0], answer);
  // The closest match wins, so "2x" is not taken for "2-x", nor "Iron (II)" for "Iron".
  for (const same of [sameMarks, sameWords, sameAnswer]) {
    const byText = item.choices.find(({ text }) => gives(text, item.answer, same));
    if (byText) return byText.label;
  }
  const letter = item.answer.match(/^\(?([a-d])(?:[.)]\s*(.*)|\s+(.*)|)$/i);
  if (!letter) return undefined;
  const label = letter[1].toLowerCase();
  // "b" and "b) Chloroplast" give b. "A nucleus" is text, not the letter a.
  if (letter[3] !== undefined) {
    const choice = item.choices.find((c) => c.label === label);
    return choice && gives(choice.text, letter[3], sameAnswer) ? label : undefined;
  }
  return label;
}

// How two answers are compared: each is put in one plain form, where only marks that
// change its meaning stay. The cases are in the table in ./quiz.test.ts: add a row there
// before a change here.
type Same = (a: string, b: string) => boolean;

// Names that take a value, so "sin (x)" is not "sin" with a note, and "sin-1" is not a name.
const FUNCTION = "(?:sin|cos|tan|cot|sec|csc|sinh|cosh|tanh|log|ln|exp|lim|sqrt|det|pi)";

// The answer without the marks around it: "*Homo sapiens*", "'cell'" and "x^{2}". The same
// marks stay where they are operators or primes, as in "2*3*4", "f' + g'" and "x^{2n}".
const unwrap = (text: string) =>
  text
    .replace(/[‘’′]/g, "'")
    .replace(/(?<![\p{L}\p{N})*])\*(?=\S)([^*]+)(?<=\S)\*(?![\p{L}\p{N}(*])/gu, "$1")
    .replace(/(?<![\p{L}\p{N})'])'(?=\S)((?:[^']|(?<=\p{L})'(?=\p{L}))+)(?<=\S)'(?![\p{L}\p{N}('])/gu, "$1")
    .replace(/([\^_])[{(](-?\d+|\p{L}(?=[)}](?!\p{L})))[)}](?!\d)/gu, "$1$2")
    .replace(/_\{(\p{L}+)\}/gu, "$1")
    .replace(/([\^_])\{([^{}]*)\}/g, "$1($2)");

function plain(text: string): string {
  const form = unwrap(text)
    .toLowerCase()
    // One way to write each mark. "1½" is "1 1/2".
    .replace(/[¼-¾⅐-⅞]/g, (part) => ` ${part.normalize("NFKC")}`)
    .replace(/⁄/g, "/")
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[″”"](?=\()/g, "''")
    .replace(/(?<=\d)\s*percent\b/g, "%")
    .replace(/(?<=\d)\s*(?:º|degrees?\b)/g, "°")
    // Marks that belong to a word: "it's", "students'", "Eureka!", "Note:", "and/or".
    .replace(/(?<=\p{L}{2})'(?=\p{L})|(?<=\p{L})'(?=\p{L}{2})|(?<=\p{L}{3}s)'(?!\s*['(])/gu, "")
    .replace(/(?<=\p{L}{3})(?:!|:(?=\s|$))/gu, " ")
    .replace(/(?<=\p{L}{3})\s*\/\s*(?=\p{L}{2})|(?<=\p{L}{2})\s*\/\s*(?=\p{L}{3})/gu, " ")
    // A dot is a decimal point only right before a digit: not in "U.S.A.", "No. 5" or "5 m."
    .replace(/(?<=\p{L})\.(?=\p{L}{2})/gu, " ")
    .replace(/(?<=\p{L})\./gu, "")
    .replace(/\.(?!\d)/g, " ")
    // The same number: .5 is 0.5, 0.50 is 0.5 and 5.00 is 5. "2.0.1" is not a number.
    .replace(/(?<![\d.])(\d*)\.(\d+)(?!\.?\d)/g, (_, whole: string, part: string) => {
      const digits = part.replace(/0+$/, "");
      return (whole || "0") + (digits && `.${digits}`);
    })
    // A gap between two numbers is a comma. A comma next to a word or at the end goes.
    .replace(/(?<=\d)\s+(?=\d)|;/g, ",")
    .replace(/(?<=\p{L}{3}\s*),|,(?=\s*(?:\p{L}{3}|$))|(?<=\p{L}\s*),(?=\s*\p{L})/gu, " ")
    .replace(/_/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\p{Sm}\-^*/()[\]{}'!:.,%°]/gu, " ")
    // A space counts only between two letters, so "5 m" is "5m" and "x + 1" is "x+1".
    .replace(/\s+/g, " ")
    .replace(/(?<![\p{L}\p{M}]) | (?!\p{L})/gu, "");
  // An answer that is only a mark, such as "?".
  return form || text.trim();
}

// A hyphen in a name, next to a word of three letters or more, or between a capital and a
// number: "self-esteem", "X-ray", "COVID-19", "B-12" and "3-D". Any other is a minus sign.
const NAME_HYPHEN = new RegExp(
  `(?<!(?<!\\p{L})${FUNCTION})(?:` +
    "(?<=\\p{L}{3})[-‐‑–](?=[\\p{L}\\d])|(?<=[\\p{L}\\d])[-‐‑–](?=\\p{L}{3})|" +
    "(?<=\\p{Lu})[-‐‑–](?=\\d)|(?<=\\d)[-‐‑–](?=\\p{Lu})" +
    `)(?!${FUNCTION}(?!\\p{L}))`,
  "gu",
);
// A number such as 1,000,000. "(2,500)" is a point, and "100, 200" is a list.
const THOUSANDS = /(?<![\d.,([{])\d{1,3}(?:,\d{3})+(?!,?\d|[)\]}])/g;
const joined = (text: string) => text.replace(THOUSANDS, (number) => number.replace(/,/g, ""));

const sameMarks: Same = (a, b) => plain(a) === plain(b);
// "self-esteem" may be typed as two words, and "e-mail" as one.
const sameWords: Same = (a, b) =>
  ["$&", " ", ""].some((hyphen) => {
    const [x, y] = [a, b].map((text) => text.replace(NAME_HYPHEN, hyphen));
    return sameMarks(x, y) || sameMarks(joined(x), joined(y));
  });

// A note at the end, as in "12 (twelve)", "Force (F = ma)" or "Water (H2O)".
function withoutNote(text: string): string {
  const [, answer, note] = text.match(/^(.*\S)\s+\(([^()]*)\)[\s.]*$/) ?? [];
  if (!answer || new RegExp(`(?<!\\p{L})${FUNCTION}$`, "iu").test(answer)) return text;
  // After a word it is a note, unless it is a Roman numeral, as in "Iron (III)", or a sum
  // with no "=", as in "theta (r + 1)".
  // After a number or a letter, it is a note only when it is words.
  const isNote = /\p{L}{2}$/u.test(answer)
    ? !/^(?:[IVX]|[ivx]{2,}|[IVX]{2,})$/.test(note.trim()) &&
      (note.includes("=") || !/[\p{L}\d)]\s*[+*<>]\s*[\p{L}\d(]|\s-\s/u.test(note))
    : /\p{L}{3}/u.test(note) &&
      !/[\d+*/^=<>]/.test(note) &&
      !new RegExp(`(?<!\\p{L})${FUNCTION}(?!\\p{L})`, "iu").test(note);
  return isNote ? answer : text;
}

// Either side may leave out the note. Two notes must say the same.
const sameAnswer: Same = (a, b) =>
  sameWords(a, b) || sameWords(withoutNote(a), b) || sameWords(a, withoutNote(b));

const isTrue = (answer: string) => /^(true|t|tama)\b/i.test(answer.trim());

// Whether what the user picked or typed is right. A true or false pick is "true" or "false".
export function isRight(item: QuizItem, given: string): boolean {
  if (!given.trim()) return false;
  if (item.kind === "choice") return given === answerLabel(item);
  if (item.kind === "true-false") return isTrue(item.answer) === (given === "true");
  return sameAnswer(given, item.answer);
}

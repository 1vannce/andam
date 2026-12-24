// Reads a saved quiz made with the "Quiz with answer key" format: numbered items, the
// choices of a multiple choice item on their own lines as a) to d), then an "Answer
// key" heading with one numbered answer a line. Items with no answer are left out.
import { mathInBlock, mathInLine, withoutWrapper } from "@/lib/document";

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

// The prompt asks for each formula as code. The items are read line by line and answers are
// compared as text, so here such code becomes the formula in its $ signs alone.
function withMathOutOfCode(lines: string[]): string[] {
  const read: string[] = [];
  for (let at = 0; at < lines.length; at++) {
    const [, fence, lang] =
      /^\s*(?:(?:[-*+>]|\d+[.)])\s+)*(`{3,}|~{3,}(?!~))([^`]*)$/.exec(lines[at]) ?? [];
    if (!fence) {
      read.push(
        lines[at].replace(/(?<![\\`])`([^`]+)`(?!`)/g, (typed, code, start) => {
          const formula = mathInLine(code);
          // "$x$2" would not be a formula.
          if (!formula || /^\d/.test(lines[at].slice(start + typed.length))) return typed;
          const signs = formula.display ? "$$" : "$";
          return `${signs}${formula.tex}${signs}`;
        }),
      );
      continue;
    }
    const closes = (line: string) => {
      // A quoted block has ">" before its marks.
      const marks = line.replace(/^[\s>]+/, "").trimEnd();
      return marks.length >= fence.length && marks === fence[0].repeat(marks.length);
    };
    let end = at + 1;
    while (end < lines.length && !closes(lines[end])) end++;
    // Never closed, so the rest is as typed.
    if (end === lines.length) return read.concat(lines.slice(at));
    const isAlone = lines[at].trim().startsWith(fence);
    const formulas = isAlone ? mathInBlock(lines.slice(at + 1, end).join("\n"), lang) : [];
    const kept =
      formulas.length > 0
        ? formulas.flatMap(({ tex }) => `$$${tex}$$`.split("\n"))
        : lines.slice(at, end + 1);
    for (const line of kept) read.push(line);
    at = end;
  }
  return read;
}

export function readQuiz(text: string): QuizItem[] {
  const typed = text.replace(/\r\n/g, "\n").trimStart();
  // A block that starts later is part of the quiz, such as an example of Markdown.
  const open = /^```+(?:markdown|md)[ \t]*\n/i.test(typed) ? withoutWrapper(typed) : typed;
  const lines = withMathOutOfCode(open.split("\n"));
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
    same(answer, text) || same(answer, text.split("\n")[0]);
  // The closest match wins, so "Iron (II)" is not taken for "Iron".
  for (const same of [sameText, sameAnswer]) {
    const byText = item.choices.find(({ text }) => gives(text, item.answer, same));
    if (byText) return byText.label;
  }
  const letter = item.answer.match(/^\(?([a-d])(?:[.)]\s*(.*)|\s+(.*)|)$/i);
  if (letter) {
    const label = letter[1].toLowerCase();
    // "b" and "b) Chloroplast" give b. "A nucleus" is text, not the letter a.
    if (letter[3] === undefined) return label;
    const choice = item.choices.find((c) => c.label === label);
    if (choice && gives(choice.text, letter[3], sameAnswer)) return label;
  }
  // The key or the choice may have a note at the end that the other leaves out, as in "Copper
  // (Cu)" or "Carbon dioxide (CO2)", if only one choice fits. When both have one, as in
  // "Iron (II)" and "Iron (III)", it counts.
  const bare = (text: string) => text.replace(/(?<=\S)\s+\([^()]*\)[\s.]*$/, "");
  const key = bare(item.answer);
  const close = item.choices.filter(({ text }) => gives(bare(text), key, sameAnswer));
  if (close.length !== 1) return undefined;
  const [{ label, text }] = close;
  return gives(bare(text), item.answer, sameAnswer) || gives(text, key, sameAnswer)
    ? label
    : undefined;
}

// How an answer is compared with the key: only clear formatting is left out, and everything
// else must be as the key has it. A key of plain words is a little looser: see sameWords. A right answer marked wrong shows next to the key, but
// a wrong one marked right may go unseen. The cases are in the table in ./quiz.test.ts: add
// a row there before a change here.
type Same = (key: string, given: string) => boolean;

// One way to write each mark, without the marks around words or formulas.
const unwrap = (text: string) =>
  text
    .trim()
    .replace(/[‐‑‒–—−]/g, "-")
    // "1½" is "1 1/2", and "2^½" is "2^(1/2)".
    .replace(/(?<=[\^_/÷]\s*-?\s*)[¼-¾⅐-⅞]|[¼-¾⅐-⅞](?=\s*\^)/g, "($&)")
    .replace(/[¼-¾⅐-⅞]/g, (part) => ` ${part.normalize("NFKC")}`)
    .replace(/⁄/g, "/")
    .replace(/[‘’′]/g, "'")
    .replace(/º/g, "°")
    .replace(/(?<!\.)\.$/, "")
    // LaTeX: "$x^{2}$" is "x^2". "x^{2n}" is "x^(2n)", since "x^2n" is also x^2 times n.
    // "$5-$10" is money, not a formula.
    .replace(/(\$\$?)(?=\S)([^$]+)(?<=\S)\1(?!\.?\d)/g, "$2")
    .replace(/([\^_])[{(](-?\d+|\p{L}(?=[)}](?!\p{L})))[)}](?!\d)/gu, "$1$2")
    .replace(/_\{(\p{L}+)\}(?!\p{L})/gu, "_$1")
    .replace(/([\^_])\{([^{}]*)\}/g, "$1($2)")
    // "*Homo sapiens*", "“cell”" and "'cell'", but not "2*3*4", "f' + g'" or "5'3".
    .replace(/(?<!\d\s*|[\p{L})*_])(\*\*?|_)(?=\S)([^*_]+)(?<=\S)\1(?![\p{L}\p{N}(*_])/gu, "$2")
    .replace(/(?<![\p{L}\p{N})'])["“](?=\S)([^"“”]+)(?<=\S)["”](?![\p{L}\p{N}(])/gu, "$1")
    .replace(/(?<![\p{L}\p{N})'])'(?=\S)((?:[^']|(?<=\p{L})'(?=\p{L}))+)(?<=\S)'(?![\p{L}\p{N}('])/gu, "$1")
    .replace(/["”″]/g, "''")
    // The dot inside the marks, as in "**Cell.**".
    .replace(/(?<!\.)\.$/, "")
    .replace(/(?<=\p{L}{3})'(?=s(?!\p{L}))/gu, "");

// The rest of the formatting: capitals, spaces and zeros that change nothing.
const tidy = (text: string) =>
  text
    .toLowerCase()
    // .5 is 0.5, 0.50 is 0.5 and 5.00 is 5. "2.0.1" and "v1.10" are not numbers.
    .replace(/(?<![\d.\p{L}])(\d*)\.(\d+)(?!\.?\d)/gu, (_, whole: string, part: string) => {
      const digits = part.replace(/0+$/, "");
      return (whole || "0") + (digits && `.${digits}`);
    })
    // "not able" keeps its space. "x + 1" is "x+1", and "5 m" is "5m".
    .replace(/\s+/g, " ")
    .replace(/ (?=[-+*/^_=<>:,;%°()[\]{}\p{Sm}])|(?<=[-+*/^_=<>:,;()[\]{}\p{Sm}]) |(?<=\d) (?=\p{L})/gu, "")
    .trim();

// The commas in a number such as 1,000,000. "(2,500)" is a point, and "100, 200" a list.
const THOUSANDS = /(?<![\d.,([{])\d{1,3}(?:,\d{3})+(?!,?\d|[)\]}]|,\s)/g;
const joined = (text: string) => text.replace(THOUSANDS, (number) => number.replace(/,/g, ""));

const sameText: Same = (key, given) => {
  const [x, y] = [key, given].map(unwrap);
  return tidy(x) === tidy(y) || tidy(joined(x)) === tidy(joined(y));
};

// A word: three letters or more with no capital inside, or a short one from everyday words
// with a hyphen. So "Wi-Fi", "co-op" and "check-up" are words, and "Vf-Vi" and "ab-cd" are not.
const WORD =
  "(?:\\p{L}\\p{Ll}{2,}|(?:[Ww]i|[Ff]i|[Hh]i|[Cc]o|[Oo]p|[Rr]e|[Ee]x|[Uu]p|[Ii]n|[Oo]n|[Oo]f|[Oo]ff|[Tt]o|[Bb]y))(?!\\p{L})";
const START = "(?<![\\p{L}\\d])";
// A hyphen between two words, or between one letter and a word, as in "x-ray".
const between = (letter: string) =>
  `(?<=${START}${WORD})-(?=${WORD})|(?<=${START}${letter})-(?=\\p{L}\\p{Ll}{2,}(?!\\p{L}))`;
// A hyphen in a name, also "COVID-19", "B-12" and "3-D". In "x-1", "2-X" and "a-b" it is a
// minus sign, and so is any hyphen in an answer with math in it.
const NAME_HYPHEN = new RegExp(
  `${between("\\p{Lu}")}|(?<=${START}(?:\\p{Lu}|\\p{Lu}\\p{L}{2,}))-(?=\\d+(?![\\p{L}\\d.]))|` +
    "(?<=(?<![\\p{L}\\d.])\\d)-(?=D(?![\\p{L}\\d]))",
  "gu",
);
const MATH = /[+*/^=<>()[\]{}\p{Sm}]|(?:^|\s)-|-\s|\d-\d/u;

// "Wi-Fi" may be typed as one word or two. A hyphen typed into a key of capitals, such as
// "ABCD", is not one in a name.
const sameName: Same = (key, given) => {
  const texts = [key, given].map(unwrap);
  if (texts.some((text) => MATH.test(text)) || !/[\p{Ll}\d]/u.test(texts[0])) return false;
  return [" ", ""].some((gap) => {
    const [x, y] = texts.map((text) => tidy(text.replace(NAME_HYPHEN, gap)));
    return x === y;
  });
};

// A key of plain words, such as "Mitochondria (powerhouse of the cell)", "U.S.A." or
// "e-mail". Its note may be left out, and its commas, dots, "!" and hyphens are formatting.
// A number, a math sign, a prime, a function, a minus sign or any other bracket in the key
// makes it strict again.
const NOT_WORDS =
  /[\d\p{No}=+*/^<>_%°$\\()[\]{}\p{Sm}-]|(?<!\p{L}{2})'|(?<!\p{L})(?:sin|cos|tan|cot|sec|csc|log|ln|exp|lim|sqrt|det|pi|theta)(?!\p{L})/iu;
const WORD_HYPHEN = new RegExp(between("\\p{L}"), "gu");
// Words in brackets after a word, or after a name such as "Vitamin C". "(F)", "(III)", "(x, y)" and "(kg)" are not notes,
// but the letters in "(e.g. an x-ray)" are fine.
const NOTE = /(?<=\p{L}{2}|\p{L}{2} \p{Lu})\s+\((?![^()]*(?<=[\s(,])(?:[b-z]|[ivx]+)(?=[\s),]))(?=[^()]*\p{Ll}{3})[\p{L}\p{M}\s,.'-]+\)$/u;

const sameWords: Same = (key, given) => {
  const [full, typed] = [key, given].map(unwrap);
  const short = full.replace(NOTE, "");
  const note = full.slice(short.length).replace(/[()]/g, " ");
  if (key.includes("$") || NOT_WORDS.test((short + note).replace(WORD_HYPHEN, " "))) return false;
  const loose = (text: string, gap: string) =>
    tidy(
      text
        .replace(WORD_HYPHEN, /\p{Ll}/u.test(full) ? gap : "-")
        .replace(/,|(?<=\p{L}{3})!/gu, " ")
        // "U.S.A." is one word, and "Dr.Jose" is two.
        .replace(/\.(?=\p{L}{2})/gu, " ")
        .replace(/(?<=\p{L})\./gu, ""),
    );
  return [full, short].some((text) =>
    [" ", ""].some((gap) => loose(text, gap) === loose(typed, gap)),
  );
};

const ELEMENTS =
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf";
// Longer symbols first, so "Co" is not read as C and then something else.
const ELEMENT = `(?:${ELEMENTS.split(" ").sort((a, b) => b.length - a.length).join("|")})`;
// A compound such as "H2O" or "Ca(OH)2", or an element that comes in small groups, such as
// "O2". "V_1" and "x_2" are variables. A charge, as in "SO4^2-", must be typed as it is.
const COMPOUND = new RegExp(
  `^(?:(?:${ELEMENT}\\d*|\\((?:${ELEMENT}\\d*)+\\)\\d*){2,}|(?:H|N|O|F|Cl|Br|I)2|O3|P4|S8)(?:\\^[-+\\d]+)?$`,
);

// "H₂O" and "$H_2O$" typed on a phone as "H2O" or "h2o". Capitals count when there are any,
// since "Co2" is not "CO2".
const sameCompound: Same = (key, given) => {
  const [x, y] = [key, given].map((text) =>
    unwrap(text)
      .replace(/^\\(?:ce|mathrm|text)\{([^{}]*)\}$/, "$1")
      .replace(/[₀-₉]/g, (digit) => digit.normalize("NFKC"))
      .replace(/_(?=\d)/g, "")
      .replace(/\^\(([-+\d]+)\)$/, "^$1")
      .replace(/\s+/g, ""),
  );
  return COMPOUND.test(x) && (x === y || x.toLowerCase() === y);
};

const sameAnswer: Same = (key, given) =>
  sameText(key, given) ||
  sameName(key, given) ||
  sameWords(key, given) ||
  sameCompound(key, given);

const isTrue = (answer: string) => /^(true|t|tama)\b/i.test(answer.trim());

// Whether what the user picked or typed is right. A true or false pick is "true" or "false".
export function isRight(item: QuizItem, given: string): boolean {
  if (!given.trim()) return false;
  if (item.kind === "choice") return given === answerLabel(item);
  if (item.kind === "true-false") return isTrue(item.answer) === (given === "true");
  return sameAnswer(item.answer, given);
}

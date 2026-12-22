import { pageRows, type PageRow, type Piece } from "./page-lines";
import { DAY } from "./study-load";

// Turns the words read from a photo into pieces of a page, like the ones a PDF gives.

type Box = { x0: number; y0: number; x1: number; y1: number };
type Word = { text: string; confidence: number; bbox: Box };
// The part of Tesseract's result that is used.
export type ReadBlock = {
  paragraphs: { lines: { words: Word[]; bbox: Box; baseline: Box }[] }[];
};

// Below this, a "word" is mostly a smudge or the edge of the table.
const MIN_CONFIDENCE = 30;

type ReadPiece = Piece & { sure: boolean };

const DAYS = new RegExp(`^(?:${DAY}\\/?)+$`);
const HALF = /^\W*(?:[AP]\.?M\.?|NN|NOON)\W*$/i;
const HOUR = "(1[0-2]|0?[1-9])";
const MINUTES = "([0-5][05])";
// A class time whose small dots were lost: "7.30-9.00 AM", "900-10 30 AM", "100230PM".
const LOST_DOTS = new RegExp(
  `^${HOUR}[.:;, ]*${MINUTES}\\s*[-–—~]*\\s*${HOUR}[.:;, ]*${MINUTES}\\s*([AP]M|NN)$`,
  "i",
);

// Puts back what is easily lost in a class time or units. Anything else stays as read,
// and the user checks every row.
function mend(row: Piece[]): Piece[] {
  const mended: Piece[] = [];
  for (let i = 0; i < row.length; i++) {
    const join = (count: number) =>
      row
        .slice(i, i + count)
        .map(({ str }) => str)
        .join(" ");
    const over = (count: number, str: string): Piece => {
      const last = row[i + count - 1];
      return { ...row[i], str, width: last.x + (last.width ?? 0) - row[i].x };
    };
    const count = [5, 4, 3, 2, 1].find(
      (count) => i + count <= row.length && LOST_DOTS.test(join(count)),
    );
    if (count) {
      const [, from, fromMinutes, to, toMinutes, half] = join(count).match(LOST_DOTS)!;
      const time = `${from}:${fromMinutes}-${to}:${toMinutes} ${half.toUpperCase()}`;
      mended.push(over(count, time));
      i += count - 1;
      continue;
    }
    // "30" or "3 0" just before the days is 3.0 units.
    const units = /^([1-6]) ?0$/;
    const size = [2, 1].find(
      (size) => units.test(join(size)) && DAYS.test(row[i + size]?.str ?? ""),
    );
    if (size) {
      mended.push(over(size, `${join(size)[0]}.0`));
      i += size - 1;
      continue;
    }
    mended.push(row[i]);
  }
  return mended;
}

// Where a table of subjects is, from the words of its header. The columns under it tell a
// code or units from a smudge better than the reader does, since neither is a real word.
type Table = {
  // Its header, and the total or the wide gap below it. A page counts up from the bottom.
  top: number;
  bottom: number;
  // How far before its column's heading a word can start.
  slack: number;
  // Left to right.
  headings: Piece[];
  units?: Piece;
  // For a table that starts with "SECTION SUBJECT DESCRIPTION".
  sectionFirst: boolean;
};

const isAlmost = (str: string, word: string) =>
  str.length === word.length &&
  [...str.toUpperCase()].filter((letter, i) => letter !== word[i]).length <= 2;

// The words the table is found by, as they should be: "SUBJEKT" beside "SECTION" and
// "DESCRIPTION" is "SUBJECT".
function mendHeader<Word extends Piece>(line: Word[]): Word[] {
  const words = ["SECTION", "SUBJECT", "DESCRIPTION"];
  if (!words.every((word) => line.some(({ str }) => isAlmost(str, word)))) return line;
  return line.map((piece) => ({
    ...piece,
    str: words.find((word) => isAlmost(piece.str, word)) ?? piece.str,
  }));
}

// Where the subjects stop when no total says so: in the middle of the first gap that is
// much wider than the ones between them. `below` has the height of each line, top down.
function gapBelow(top: number, below: number[], size: number): number {
  let widest = size * 1.6;
  for (let i = 0, above = top; i < below.length; above = below[i++]) {
    const gap = above - below[i];
    if (i > 0 && gap > widest * 2.5) return (above + below[i]) / 2;
    widest = Math.max(widest, gap);
  }
  return -Infinity;
}

function tableOf(lines: Piece[][]): Table | undefined {
  for (const line of lines) {
    const find = (heading: RegExp) => line.find(({ str }) => heading.test(str));
    const name = find(/^(?:description|descriptive|title)$/i);
    const code = find(/^(?:subject|course|code)$/i);
    if (!name || !code || code.x > name.x) continue;
    const section = find(/^section$/i);
    const slack = name.fontSize / 2;
    // "UNIT" can be read with other letters after "UN".
    const units = line.find(({ str, x }) => x > name.x && /^un/i.test(str));
    // Not the fees beside the subjects, which have a total and gaps of their own.
    const below = lines
      .flat()
      .filter(({ x, y }) => y < name.y - slack && x < (units?.x ?? Infinity))
      .sort((a, b) => b.y - a.y);
    // It starts left of the names, since a subject's name can have the word too.
    const total =
      below.find(({ str, x }) => x < name.x - slack && /^(?:sub)?total$/i.test(str))?.y ??
      -Infinity;
    const gap = gapBelow(
      name.y,
      below.map(({ y }) => y),
      name.fontSize,
    );
    return {
      top: name.y,
      bottom: Math.max(total, gap),
      slack,
      headings: [...line].sort((a, b) => a.x - b.x),
      units,
      sectionFirst: !!section && section.x < code.x,
    };
  }
}

const inTable = ({ top, bottom, slack }: Table, y: number) =>
  y < top - slack && y > bottom + slack / 2;

const headingOf = ({ headings, slack }: Table, { x }: Piece): Piece | undefined =>
  headings.filter((heading) => x >= heading.x - slack).at(-1);

const isUnder = (table: Table, piece: Piece, name: RegExp) =>
  name.test(headingOf(table, piece)?.str ?? "");

// By the middle of the word, since units can stand in the middle of their column.
const isUnits = ({ units, slack }: Table, { x, width = 0 }: Piece) =>
  !!units &&
  x + width / 2 > units.x - slack &&
  x + width / 2 < units.x + (units.width ?? 0) + slack;

// "300" in the units column is 3.00. Units only tell that a row is a subject, and are
// never shown or saved, so letters that look like "3", "1" or "0" there count as those.
function unitsOf(text: string): string | undefined {
  const units = text
    .replace(/[ajJ]/g, "3")
    .replace(/[oO]/g, "0")
    .replace(/[liI]/g, "1")
    .replace(/[\s.,:]/g, "")
    .match(/^([1-9])(0{0,2})$/);
  return units ? units[1] + (units[2] && `.${units[2]}`) : undefined;
}

function mendUnits(table: Table, row: Piece[]): Piece[] {
  const own = row.filter((piece) => isUnits(table, piece));
  const units = unitsOf(own.map(({ str }) => str).join(""));
  if (!units) return row;
  return row
    .filter((piece) => piece === own[0] || !own.includes(piece))
    .map((piece) => (piece === own[0] ? { ...piece, str: units } : piece));
}

const textOf = (words: Piece[]) => words.map(({ str }) => str).join(" ");

// The words of a code, with the symbols that a photo gives for a letter or a digit.
const plainCode = (words: Piece[]) =>
  textOf(words)
    .replace(/[€£]/g, "E")
    .replace(/[!|]/g, "1")
    .replace(/[^A-Za-z0-9 /-]/g, "")
    .replace(/^[^A-Za-z]+|[^A-Za-z0-9]+$/g, "");

// With its number, as in "XYZ-Q 4507", "XY QRS 2" or "K MAJOR 2".
const NUMBERED =
  /^(?:[A-Z] (?=[A-Z]{2,6} \d))?[A-Za-z]{2,8}(?:-[A-Z]{1,6}| [A-Z]{2,6})?[ -]?\d{1,4}[A-Za-z]?$/;
// Whether a code has all its parts, as those or "QRS-TU" have.
const isWhole = (code: string) => NUMBERED.test(code) || /^[A-Z]{2,8}-[A-Z]{1,6}$/.test(code);

// A subject code as the study load reader takes it: with its number, or in one word. It is
// shown only when a subject has no name.
function codeOf(words: Piece[]): string {
  const code = plainCode(words);
  return NUMBERED.test(code.replace(/\/\S+$/, "")) ? code : code.replace(/[ /]+/g, "-");
}

// The end of a code that wraps before its number: "2", or "4507/QrsT8".
const WRAPPED_NUMBER = /^\d{1,4}[A-Za-z]?(?:\/\S+)?$/;

// Whether the words under a heading are more than its own, since a column can start away
// from its heading: "XY 4507 KITE MAKING" for a code, or "ZZ901 XY 4507" for a section.
function isCrowded(section: Piece[], code: Piece[]): boolean {
  // A code starts with a letter, so the start of this one is with the section.
  if (section.length > 1 && !/^[A-Za-z€£]/.test(textOf(code))) return true;
  const words = plainCode(code).split(" ");
  const hasNumber = words.length === 2 && /\d/.test(words[1]);
  return words.length > 1 && !hasNumber && !NUMBERED.test(plainCode(code).replace(/\/\S+$/, ""));
}

// The most letters that a code's second line can have, or its first one with no number.
const MAX_WRAPPED = 12;
// "TIME", or what it can be read as: "TlME", "TINE" or "THE". Never "TITLE".
const TIME_HEADING = /^t[il1!]?[mnh][ef]$/i;

// The rows of a table that starts with the section, each with a section and a code that
// the study load reader knows, even where a hyphen or a digit was lost. Only a row with
// something in the units column, or a whole code and a name, is a subject. Any other stays
// as it was read, such as what is printed under the table, unless it goes on with the row
// above.
function sectionRows(table: Table, rows: PageRow[]): Piece[][] {
  const start = table.headings.find(({ str }) => /^section$/i.test(str))!.x;
  const done: { section?: Piece; code: Piece[]; rest: Piece[] }[] = [];
  const sectionOf = (items: Piece[]) =>
    items.filter((piece) => isUnder(table, piece, /^section$/i));
  // `pageRows` puts a number right under a code's first word next to that word. No word is
  // read with a space in it, so what comes after one goes to the end: "QR 2", "STUV".
  const subjectOf = (items: Piece[]) => {
    const words = items
      .filter((piece) => isUnder(table, piece, /^subject$/i))
      .map((piece) => ({ piece, parts: piece.str.split(" ") }));
    return [
      ...words.map(({ piece, parts }) => ({ ...piece, str: parts[0] })),
      ...words.flatMap(({ piece, parts }) => parts.slice(1).map((str) => ({ ...piece, str }))),
    ];
  };
  // Whether a row's code, such as "QRS TUV", has its number close under it.
  const wraps = (code: Piece[], y: number, below?: PageRow) =>
    !!below &&
    /^[A-Za-z -]+$/.test(textOf(code)) &&
    textOf(code).length <= MAX_WRAPPED &&
    y - below.items[0].y <= table.slack * 4 &&
    sectionOf(below.items).length === 0 &&
    !below.items.some((piece) => isUnits(table, piece)) &&
    WRAPPED_NUMBER.test(textOf(subjectOf(below.items)));
  for (const [n, { items }] of rows.entries()) {
    const section = sectionOf(items);
    const code = subjectOf(items);
    const rest = items.filter((piece) => {
      const heading = headingOf(table, piece);
      if (!heading || /^(?:section|subject)$/i.test(heading.str)) return false;
      // The fees beside the subjects.
      if (/^(?:fee|amount)$/i.test(heading.str)) return false;
      // What is left of an empty time.
      const isTime = TIME_HEADING.test(heading.str);
      return !isTime || /\d/.test(piece.str) || DAYS.test(piece.str) || HALF.test(piece.str);
    });
    const text = section.map(({ str }) => str).join("");
    const hasSection = text.replace(/[^\p{L}\p{N}]/gu, "").length >= 3;
    const hasUnits = items.some((piece) => isUnits(table, piece));
    // Not the end of the code above, whose own second code can look whole: "4507/QRS-A1".
    const hasCode = !WRAPPED_NUMBER.test(textOf(code)) && isWhole(plainCode(code));
    if (isCrowded(section, code) && !wraps(code, items[0].y, rows[n + 1])) {
      done.push({ code: [], rest: items });
      continue;
    }
    if ((hasUnits && (hasSection || code.length > 0)) || (hasCode && rest.length > 0)) {
      // The digit in a section is what tells a row. The row's number stands in for one
      // that was misread.
      const str = /\d/.test(text) ? text : `${done.length + 1}.`;
      done.push({ section: { ...items[0], x: start, str }, code, rest });
      continue;
    }
    const above = done.at(-1);
    const isClose = above?.section && above.section.y - items[0].y <= table.slack * 4;
    const isShort = textOf(code).length <= MAX_WRAPPED;
    if (hasSection || !above?.section || (code.length > 0 && (hasCode || !isClose || !isShort))) {
      done.push({ code: [], rest: items });
      continue;
    }
    // A code or a name that wraps in its column belongs to the row it started on.
    above.code.push(...code);
    if (rest.length > 0) done.push({ code: [], rest });
  }
  return done.map(({ section, code, rest }) => {
    if (!section) return rest;
    const str = codeOf(code);
    // With no code left, the section stands in for it, so no word of the name does.
    return [section, { ...(code[0] ?? section), str: str.length > 1 ? str : section.str }, ...rest];
  });
}

export function piecesOf(blocks: ReadBlock[]): Piece[] {
  const lines = blocks.flatMap(({ paragraphs }) =>
    paragraphs.flatMap(({ lines }) =>
      lines.map(({ words, bbox, baseline }) => {
        const line = words.flatMap(({ text, confidence, bbox: { x0, x1 } }): ReadPiece[] => {
          // What is left of a table's line, at either end of a word.
          const str = text.replace(/^[|[\]{}!_~«»]+|[|[\]{}_~«»]+$/g, "");
          if (!/[\p{L}\p{N}:&]/u.test(str)) return [];
          // A photo counts down from the top, and a page up from the bottom.
          const y = -(baseline.y0 + baseline.y1) / 2;
          const sure = confidence >= MIN_CONFIDENCE;
          return [{ str, x: x0, y, width: x1 - x0, fontSize: bbox.y1 - bbox.y0, sure }];
        });
        return mendHeader(line);
      }),
    ),
  );
  const table = tableOf(lines);
  const isKnown = (piece: Piece) => {
    if (!table) return false;
    if (table.headings.some(({ x, y }) => x === piece.x && y === piece.y)) return true;
    if (!inTable(table, piece.y)) return false;
    if (isUnits(table, piece)) return true;
    if (!table.sectionFirst) return false;
    return (
      isUnder(table, piece, /^(?:section|subject)$/i) ||
      (isUnder(table, piece, /^(?:descri|title$)/i) && /^\p{L}{3,}$/u.test(piece.str))
    );
  };
  const pieces = lines
    .flat()
    .flatMap(({ sure, ...piece }) => (sure || isKnown(piece) ? [piece] : []));
  const rows = pageRows(pieces);
  if (!table) return rows.flatMap(({ items }) => mend(items));
  const inside = rows
    .filter(({ y }) => inTable(table, y))
    .map((row) => ({ ...row, items: mendUnits(table, row.items) }));
  const outside = rows.filter(({ y }) => !inTable(table, y)).map(({ items }) => items);
  const subjects = table.sectionFirst
    ? sectionRows(table, inside)
    : inside.map(({ items }) => items);
  // Each piece keeps its place, so the order here does not matter.
  return [...outside, ...subjects].flatMap(mend);
}

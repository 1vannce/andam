import { cellsOf, pageRows, type Cell, type PageRow, type Piece } from "./page-lines";
import { looksLikeSubject, parseStudyLoad } from "./study-load";

// Finds saved details in a study load, or in an old worksheet or lesson plan. It runs in
// the browser, and the user checks every value before anything is saved. What it cannot
// find is left out, never guessed. A student ID, fees and the rest are never returned.
// Settings loads it with import() when a file is picked, since it brings in zod.

export type Kind = "load" | "work";
// `check` marks a value that can be wrong, such as one found by where it is on the page.
export type Found = { label: string; value: string; check?: boolean };

type Line = { cells: Cell[]; text: string; row: PageRow };

const linesOf = (pages: Piece[][]): Line[][] =>
  pages.map((items) =>
    pageRows(items).flatMap((row) => {
      const cells = cellsOf(row);
      return cells.length > 0 ? [{ cells, text: cells.map(({ text }) => text).join(" "), row }] : [];
    }),
  );

// "Yr. & Sec." and "yr and sec" are the same label.
const keyOf = (label: string) =>
  label
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.'’]/g, "")
    .replace(/[/,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// How schools and teachers write the labels Andam knows. Words as keyOf gives them.
const WORDS: Record<string, string[]> = {
  Name: ["name", "full name", "complete name"],
  "Name of Student": ["name of student", "student name", "students name", "student"],
  Section: ["section"],
  "Year & Section": [
    "year and section",
    "year section",
    "yr and section",
    "yr and sec",
    "yr sec",
    "grade and section",
    "grade section",
    "year level and section",
    "course year and section",
    "course year section",
    "course yr and section",
    "course yr and sec",
  ],
  Program: ["program", "degree", "degree program", "program of study"],
  "A.Y.": ["ay", "sy", "academic year", "school year"],
  Sem: ["sem", "semester", "term"],
  Subject: ["subject", "learning area"],
  Teacher: ["teacher", "subject teacher"],
  "Name of Instructor": ["name of instructor", "instructor", "instructors name", "professor"],
  Course: ["course"],
  "Group number": ["group number", "group no", "group"],
  Members: ["members", "group members"],
};

type Words = Map<string, string>;

// Every way to write a label, to the label it gives. A label the user's formats ask for
// gives itself. On a study load, "Course" is the degree.
function labelWords(kind: Kind, labels: string[]): Words {
  const words = new Map<string, string>();
  for (const [label, list] of Object.entries(WORDS)) {
    for (const word of list) words.set(word, label);
  }
  for (const label of labels) words.set(keyOf(label), label);
  if (kind === "load") words.set("course", "Program");
  return words;
}

// Any label after a value ends it, known or not: "SAMPLE, STUDENT ID No.: 0000000".
const NEXT_LABEL =
  /\s(?:(?:student|id|lrn|stud)\s+)?(?:(?:id|no|number)\b\.?\s*)?[A-Za-z][A-Za-z.&/]*\s*:(?!\d)|\s(?:student\s+)?(?:id|lrn)\s*(?:no|number|#)?\b\.?\s*:?\s*[\d-]{4,}/i;

// The value before the next label. When that label is not one Andam knows, such as
// "Civil Status:", its first words can be left on the value, so it is one to check.
function cutAtLabel(value: string, words: Words) {
  const next = ` ${value}`.match(NEXT_LABEL);
  if (!next) return { value, whole: true, check: false };
  const before = value.slice(0, Math.max(0, next.index! - 1)).trim();
  const label = next[0].replace(/:\s*$/, "");
  const parts = before.split(" ");
  // "BSIT Year &" before "Section:" ends at "BSIT".
  for (let taken = Math.min(4, parts.length); taken >= 0; taken--) {
    const start = parts.length - taken;
    if (words.has(keyOf([...parts.slice(start), label].join(" ")))) {
      return { value: parts.slice(0, start).join(" "), whole: false, check: false };
    }
  }
  return { value: before, whole: false, check: !/\b(?:id|lrn|no)\b/i.test(label) };
}

// The other headings of a table of subjects, which are not values.
const HEADINGS = ["code", "title", "description", "unit", "units", "day", "days", "time"];

// Nothing typed: a line to write on, or a blank that Andam marked.
const isEmpty = (value: string) => !/[A-Za-z0-9]/.test(value) || /^\[BLANK\b/i.test(value);

type Pair = Found & { line: Line };

// A title or the first part of a work.
const TITLE =
  /\b(?:lesson (?:plan|log|exemplar)|work\s?sheet|activity|exercise|laboratory (?:report|activity)|objectives?|module|quiz|reviewer|assignment|procedures?)\b/i;
// "II. Subject Matter" starts a part too.
const startsPart = (text: string) => TITLE.test(text) || /^[IVX]+\./.test(text);

// In a table, a long value goes on under itself, in its own column. Gives the rest of it,
// and whether it surely belongs: the value then ran out of room before the next column.
function wrapped(line: Line, at: number, value: Cell, next: Line | undefined, words: Words) {
  if (!next || line.cells.length < 2) return undefined;
  const size = Math.max(line.row.size, next.row.size);
  if (line.row.y - next.row.y > 1.6 * size) return undefined;
  const isLabel = ({ text }: Cell) =>
    text.includes(":") || words.has(keyOf(text)) || HEADINGS.includes(keyOf(text));
  // The header of the table below.
  if (next.cells.filter(isLabel).length > 1) return undefined;
  const starts = [line.cells[at].x, value.x];
  const rest = next.cells.find(({ x }) => starts.some((start) => Math.abs(x - start) <= 3));
  if (!rest || isLabel(rest) || startsPart(rest.text)) return undefined;
  const column = line.cells.find(({ x }) => x > value.x);
  const word = (rest.end - rest.x) * (rest.text.split(" ")[0].length / rest.text.length);
  return { text: rest.text, sure: !!column && column.x - value.end < word + 2 * size };
}

// A photo can leave a scrap at the end of a name, or read its last letters as a smaller
// word. A lone letter or mark goes. A word stays, since it can be a part of the name, and
// either way the name is one to check.
function withoutScraps(value: string, from: Cell, { row }: Line) {
  const items = row.items.filter(
    ({ str, x }) => x >= from.x && x < from.end && value.includes(str.trim()),
  );
  const size = Math.max(...items.map(({ fontSize }) => fontSize));
  let [name, check] = [value, false];
  for (const { str, fontSize } of [...items].reverse()) {
    const word = str.trim();
    if (fontSize >= size * 0.7 || !name.endsWith(word)) break;
    check = true;
    if (/\p{L}{2}/u.test(word)) break;
    name = name.slice(0, -word.length).trim();
  }
  return { value: name, check };
}

// The values beside a label: "Name: Sample", or the label and value in two columns.
function pairsIn(lines: Line[], words: Words): Pair[] {
  const pairs: Pair[] = [];
  lines.forEach((line, n) => {
    // A table's header has labels with no values of their own under this row.
    const headers = line.cells.filter(({ text }) => words.has(keyOf(text))).length;
    line.cells.forEach((cell, i) => {
      const colon = cell.text.indexOf(":");
      const label = words.get(keyOf(colon < 0 ? cell.text : cell.text.slice(0, colon)));
      if (!label || (colon < 0 && headers > 2)) return;
      let value = colon < 0 ? "" : cell.text.slice(colon + 1).trim();
      let from = cell;
      if (!value) {
        from = line.cells[i + 1];
        value = from?.text.replace(/^:\s*/, "") ?? "";
        // The next column can be another label, with this one left empty.
        if (value.includes(":") || words.has(keyOf(value))) return;
      }
      const cut = cutAtLabel(value, words);
      value = cut.value;
      if (value && NAMES.includes(label)) {
        const name = withoutScraps(value, from, line);
        value = name.value;
        cut.check ||= name.check;
      }
      if (isEmpty(value) || HEADINGS.includes(keyOf(value))) return;
      const more = cut.whole ? wrapped(line, i, from, lines[n + 1], words) : undefined;
      if (more?.sure) value = `${value} ${more.text}`;
      // A label close behind can leave one of its words on the value, and a value on two
      // lines can miss its end.
      pairs.push({ label, value, line, ...((cut.check || more) && { check: true }) });
    });
  });
  return pairs;
}

// An ID, a phone number or an email is never part of a detail Andam keeps, other than
// the school's own in a letterhead or footer. A name has no digits at all.
const NAMES = ["Name", "Name of Student", "Teacher", "Name of Instructor"];
const isSafe = ({ label, value }: Found) => {
  if (label === "Letterhead" || label === "Footer") return value.length <= 500;
  // A school year, such as in "1st Semester 2026-2027", is not an ID.
  const rest = value.replace(/(?<![\d-])(20\d{2}) ?- ?(20\d{2})(?![\d-])/g, (years, from, to) =>
    Number(to) === Number(from) + 1 ? "" : years,
  );
  if (label !== "A.Y." && /\d[\d -]{4,}\d|@/.test(rest)) return false;
  return !(NAMES.includes(label) && /\d/.test(value)) && value.length <= 800;
};

const firstOfEach = (found: Found[]) =>
  found.filter(
    (one, i) => isSafe(one) && found.findIndex((f) => f.label === one.label && isSafe(f)) === i,
  );

const YEARS = /(?<!\d)(20\d{2})\s*[-–/]\s*(20\d{2}|\d{2})(?!\d)/g;
const YEAR_LABEL = /(?:\ba\.?\s?y\b\.?|\bs\.?\s?y\b\.?|academic year|school year)[\s:,]*$/i;

// The academic year, as "2026-2027". Two different ones, such as a curriculum's, count
// only when a label says which is the one.
function academicYear(text: string): string | undefined {
  const all = [...text.matchAll(YEARS)].flatMap((match) => {
    const [, from, to] = match;
    if (Number(to.slice(-2)) !== (Number(from) + 1) % 100) return [];
    const before = text.slice(0, match.index);
    if (/(?:curriculum|effective)[^\n\d]{0,20}$/i.test(before)) return [];
    return [{ value: `${from}-${Number(from) + 1}`, labelled: YEAR_LABEL.test(before) }];
  });
  const named = all.filter(({ labelled }) => labelled);
  const values = new Set((named.length > 0 ? named : all).map(({ value }) => value));
  return values.size === 1 ? [...values][0] : undefined;
}

const ORDER: Record<string, string> = {
  "1": "1st",
  "1st": "1st",
  first: "1st",
  "2": "2nd",
  "2nd": "2nd",
  second: "2nd",
  "3": "3rd",
  "3rd": "3rd",
  third: "3rd",
};
const SEMESTER = /\b(1st|2nd|3rd|first|second|third)\s+(sem(?:ester)?|trimester|term)\b/gi;

function semester(text: string, labelled?: string): string | undefined {
  const values = new Set(
    [...text.matchAll(SEMESTER)].map(([, order, name]) => {
      const part = name.toLowerCase();
      const word = part.startsWith("sem") ? "Semester" : part === "term" ? "Term" : "Trimester";
      return `${ORDER[order.toLowerCase()]} ${word}`;
    }),
  );
  if (values.size === 1) return [...values][0];
  if (values.size > 1 || !labelled) return undefined;
  const order = ORDER[labelled.toLowerCase()];
  if (order) return `${order} Semester`;
  return /^(?:summer|mid-?year)\b/i.test(labelled) ? labelled : undefined;
}

function detailsFromLoad(pages: Line[][]): Found[] {
  const lines = pages.flat();
  const text = lines.map((line) => line.text).join("\n");
  const pairs = pairsIn(lines, labelWords("load", []));
  const beside = (...labels: string[]) =>
    pairs.find((pair) => labels.includes(pair.label) && isSafe(pair));
  const as = (label: string, pair: Pair | undefined): Found[] =>
    pair ? [{ label, value: pair.value, ...(pair.check && { check: true }) }] : [];
  const section = beside("Section");
  // A section such as "BSIT 3-1" has the year in it. One such as "A" does not.
  const whole = beside("Year & Section") ?? (/\d/.test(section?.value ?? "") ? section : undefined);
  const year = academicYear(text);
  const sem = semester(text, beside("Sem")?.value);
  return [
    ...as("Name", beside("Name", "Name of Student")),
    ...as("Program", beside("Program")),
    ...(whole ? as("Year & Section", whole) : as("Section", section)),
    ...(year ? [{ label: "A.Y.", value: year }] : []),
    ...(sem ? [{ label: "Sem", value: sem }] : []),
  ];
}

const SCHOOL =
  /\b(?:school|college|university|academy|institute|republic|department of education|campus)\b/i;
const MAX_LETTERHEAD = 5;

// The top lines, when one of them names a school.
function letterhead(first: Line[], labelled: Set<Line>): string | undefined {
  const end = first.findIndex((line) => labelled.has(line) || TITLE.test(line.text));
  // With nothing below to end it, there is no telling where it stops.
  if (end < 1 || end > MAX_LETTERHEAD) return undefined;
  const top = first.slice(0, end).map(({ text }) => text);
  return top.some((text) => SCHOOL.test(text)) ? top.join("\n") : undefined;
}

const PAGE_NUMBER = /^(?:page\s*)?\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?$/i;
const withoutPage = (text: string) =>
  text.replace(/\s*\|?\s*\bpage\s*\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?\s*$/i, "").trim();

// The bottom line, when it is on every page or stands well apart from the text above.
function footer(pages: Line[][], labelled: Set<Line>): string | undefined {
  const bottoms = pages
    .filter((lines) => lines.length > 1)
    .map((lines) => lines.filter(({ text }) => !PAGE_NUMBER.test(text)))
    .filter((lines) => lines.length > 1);
  const last = bottoms[0]?.at(-1);
  if (!last || labelled.has(last)) return undefined;
  const text = withoutPage(last.text);
  if (isEmpty(text)) return undefined;
  if (bottoms.length > 1) {
    return bottoms.every((lines) => withoutPage(lines.at(-1)!.text) === text) ? text : undefined;
  }
  const above = bottoms[0].at(-2)!;
  return above.row.y - last.row.y > 4 * Math.max(last.row.size, above.row.size) ? text : undefined;
}

// Names listed one a line under "Members:".
function moreMembers({ value, line }: Pair, pages: Line[][], labelled: Set<Line>): string {
  const lines = pages.find((page) => page.includes(line))!;
  const names = [value];
  let above = line;
  for (const next of lines.slice(lines.indexOf(line) + 1)) {
    const apart = above.row.y - next.row.y > 3 * Math.max(above.row.size, next.row.size);
    if (apart || startsPart(next.text)) break;
    const name = next.text.replace(/^(?:\d{1,2}[.)]|[-•])\s*/, "");
    const isName = /^[\p{L}.,' -]{3,50}$/u.test(name) && /^\p{Lu}/u.test(name);
    if (labelled.has(next) || !isName || names.length >= 15) break;
    names.push(name);
    above = next;
  }
  return names.join("\n");
}

function detailsFromWork(pages: Line[][], labels: string[]): Found[] {
  const pairs = pairsIn(pages.flat(), labelWords("work", labels));
  const labelled = new Set(pairs.map(({ line }) => line));
  const found: Found[] = pairs.map((pair) => {
    const value = pair.label === "Members" ? moreMembers(pair, pages, labelled) : pair.value;
    // Where the list of names ends is a guess.
    const check = pair.check || value !== pair.value;
    return { label: pair.label, value, ...(check && { check }) };
  });
  const top = letterhead(pages[0] ?? [], labelled);
  if (top) found.push({ label: "Letterhead", value: top, check: true });
  const bottom = footer(pages, labelled);
  if (bottom) found.push({ label: "Footer", value: bottom, check: true });
  return firstOfEach(found);
}

const LOAD_TITLE =
  /\b(?:study load|certificate of (?:registration|enrol?lment|matriculation)|(?:registration|enrol?lment|assessment) form)\b/i;

// What the file is, or nothing when it could be either, so the user is asked.
export function kindOf(pages: Piece[][]): Kind | undefined {
  const lines = linesOf(pages);
  const text = lines
    .flat()
    .map((line) => line.text)
    .join("\n");
  const classes = parseStudyLoad(text).filter(
    (subject) => looksLikeSubject(subject) && subject.meetings.length > 0,
  );
  const load = classes.length > 1 || LOAD_TITLE.test(text);
  const work = TITLE.test(text) || pairsIn(lines.flat(), labelWords("work", [])).length > 0;
  // A study load has a name and a section too, so labels alone do not make it a work.
  if (load) return TITLE.test(text) && classes.length < 2 ? undefined : "load";
  return work ? "work" : undefined;
}

// `labels` are the ones the user's formats ask for, with their own.
export const findDetails = (pages: Piece[][], kind: Kind, labels: string[]): Found[] =>
  kind === "load" ? detailsFromLoad(linesOf(pages)) : detailsFromWork(linesOf(pages), labels);

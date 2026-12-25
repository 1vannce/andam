import { addDays } from "./tasks";

// Finds a due date and a subject in the title of a new task, such as "Lab report Friday
// Biology". It only suggests: when a word can mean two things, it finds nothing.

// Whatever the app's language is, since people mix them. Sunday first. "Linggo" is not here:
// it is also a week.
const DAY_NAMES = [
  ["sunday", "domingo", "dominggo"],
  ["monday", "lunes"],
  ["tuesday", "martes"],
  ["wednesday", "miyerkules", "miyerkoles", "mierkoles", "merkules"],
  ["thursday", "huwebes", "webes"],
  ["friday", "biyernes", "byernes"],
  ["saturday", "sabado"],
];
const TODAY = ["today", "karong adlawa", "ngayong araw"];
const TOMORROW = ["tomorrow", "ugma", "bukas"];
const MONTHS = [
  ["january", "jan", "enero"],
  ["february", "feb", "pebrero"],
  ["march", "mar", "marso"],
  ["april", "apr", "abril"],
  ["may", "mayo"],
  ["june", "jun", "hunyo"],
  ["july", "jul", "hulyo"],
  ["august", "aug", "agosto"],
  ["september", "sept", "sep", "setyembre"],
  ["october", "oct", "oktubre"],
  ["november", "nov", "nobyembre"],
  ["december", "dec", "disyembre"],
];
// A week or a Sunday, and now or today.
const UNSURE = ["linggo", "karon", "ngayon"];
// With one of these anywhere, a day can be in another week, or over.
const OTHER_WEEK = [
  "next", "last", "every", "each", "sunod", "matag", "kada", "semana", "niadtong",
  "susunod", "nakaraang", "tuwing", "noong",
];
// With one of these before it, a day is not the one the task is due.
const NOT_THAT_DAY = [
  "before", "after", "since", "from", "until", "than", "not",
  "una sa", "human sa", "gikan sa", "hangtod", "hantod", "bago", "pagkatapos ng", "mula", "hanggang",
  "dili", "wala", "hindi",
];
// With one of these right before it, a day is a name.
const NAMES = ["good", "black", "ash", "mr", "ms", "mrs", "dr", "prof"];
// These go away with the day or the subject they lead to.
const TO_A_DAY = ["due", "deadline", "on", "by", "this", "for", "sa", "ng", "og", "para", "kay", "karong", "ngayong"];
const TO_A_SUBJECT = ["in", "for", "sa", "ng", "og", "para"];
// The title needs a subject that comes after one of these, or before one of the others.
const NEEDS_NEXT = [
  "to", "about", "of", "with", "from", "on", "by", "and", "or", "the", "ang", "ug",
  "bahin sa", "mahitungod sa", "tungkol sa",
];
const NEEDS_LAST = ["and", "or", "vs", "ug", "at", "is"];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Longest first, so "sept" is not read as "sep".
const oneOf = (words: string[]) =>
  `(?:${words
    .toSorted((a, b) => b.length - a.length)
    .map((word) => escape(word).replace(/\s+/g, "\\s+"))
    .join("|")})`;
// Whole words only. A hyphen or an apostrophe is part of a word, as in "today's".
const START = "(?<![\\p{L}\\p{N}'’-])";
const END = "(?![\\p{L}\\p{N}'’-])";
const whole = (inside: string, flags = "giu") => new RegExp(START + inside + END, flags);

const DAY = whole(oneOf([...TODAY, ...TOMORROW, ...DAY_NAMES.flat()]));
// "Dec 28", "December 28th", "Dec 28, 2026" or "Dec 28,2026".
const DATE = whole(`(${oneOf(MONTHS.flat())})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:(?:,\\s*|\\s+)(\\d{4}))?`);
const has = (words: string[]) => new RegExp(whole(oneOf(words)).source, "iu");
const HAS_UNSURE = has(UNSURE);
const HAS_OTHER_WEEK = has(OTHER_WEEK);
// "Dec 28-30", "Dec 28 to 30" and "Dec 28, 30", but not "Dec 28, 5pm".
const MORE_DAYS = /^(?:\s*[-–—/,&]\s*|\s+(?:to|or|and|until|ug|o|hanggang|hangtod)\s+)\d{1,2}(?![\d:]|\s*[ap]\.?m)/iu;
// "Dec 5 ka pahina" counts pages.
const COUNTS = /^\s+ka\s/iu;
// Another date in the rest of the text: "4 Jan", "Jan 4" or "01/04".
const OTHER_DATE = new RegExp(
  `\\d(?:st|nd|rd|th)?\\s+${oneOf(MONTHS.flat())}${END}|${START}${oneOf(MONTHS.flat())}\\.?\\s+\\d|\\d/\\d`,
  "iu",
);
const endsIn = (words: string[], more = "") =>
  new RegExp(`(?:${START}${oneOf(words)}${more}[\\s:]*)+$`, "iu");
const ENDS_IN_NOT = endsIn(NOT_THAT_DAY);
const ENDS_IN_NAME = endsIn(NAMES, "\\.?");
const ENDS_IN_NEED = endsIn(NEEDS_NEXT);
const STARTS_IN_NEED = new RegExp(`^\\s*(?:&|${oneOf(NEEDS_LAST)}${END})`, "iu");
const BEFORE_DAY = endsIn(TO_A_DAY);
// Can stand between a word of `NOT_THAT_DAY` and the day, as in "bago ang Biyernes".
const BETWEEN = endsIn([...TO_A_DAY, "the", "ang"]);
const BEFORE_SUBJECT = endsIn(TO_A_SUBJECT);

// A name such as "IT" is also a word, so it counts only in capitals.
const nameFlags = (name: string) => (/^\p{Lu}{1,2}$/u.test(name) ? "gu" : "giu");

const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);

type Found = { index: number; length: number };
type Subject = { id: string; name: string };
export type TaskFromText = { title: string; dueDate: string | null; spaceId: string | null };

// `today` is the user's own day, and undefined when a date is not wanted. `subjects` are the
// ones to look for. Nothing found, or no title left, gives undefined.
export function taskFromText(
  text: string,
  today: string | undefined,
  subjects: Subject[],
): TaskFromText | undefined {
  let title = text.normalize("NFC");
  let dueDate: string | null = null;
  if (today) {
    const day = findDay(title, today);
    if (day === "unsure") return undefined;
    if (day) {
      dueDate = day.date;
      title = without(title, day, BEFORE_DAY);
    }
  }

  const fits = subjects.flatMap(({ id, name }) => {
    const words = name.normalize("NFC").trim();
    const found = words ? [...title.matchAll(whole(oneOf([words]), nameFlags(words)))] : [];
    return found.length > 0 ? [{ id, found }] : [];
  });
  const subject = fits.length === 1 ? fits[0] : undefined;
  // In "Read Biology notes" or "Read about Biology", the title needs the name too.
  const extra = subject?.found
    .map((match) => ({ index: match.index, length: match[0].length }))
    .findLast(({ index, length }) => {
      const before = title.slice(0, index);
      const after = title.slice(index + length);
      if (!hasWords(before)) return !STARTS_IN_NEED.test(after);
      return !hasWords(after) && !ENDS_IN_NEED.test(before) && !/&\s*$/.test(before);
    });
  if (extra) title = without(title, extra, BEFORE_SUBJECT);

  if ((!dueDate && !subject) || !hasWords(title)) return undefined;
  return { title: tidy(title), dueDate, spaceId: subject?.id ?? null };
}

// The one day in the text. Two of them, or a word that can mean something else, is "unsure".
function findDay(text: string, today: string): (Found & { date: string }) | "unsure" | undefined {
  if (HAS_UNSURE.test(text)) return "unsure";
  const days = [...text.matchAll(DAY)].map((match) => ({ match, date: fromDay(match[0], today) }));
  const dates = [...text.matchAll(DATE)]
    // "may" is also a Tagalog and Bisaya word, as in "may 5 ka pahina".
    .filter((match) => match[1].toLowerCase() !== "may" || (match[1] !== "may" && match.index > 0))
    .map((match) => ({ match, date: fromDate(match, today) }));
  const all = [...days, ...dates];
  if (all.length === 0) return undefined;
  const [{ match, date }] = all;
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  if (all.length > 1 || !date || HAS_OTHER_WEEK.test(text) || ENDS_IN_NAME.test(before)) return "unsure";
  if (ENDS_IN_NOT.test(before) || ENDS_IN_NOT.test(before.replace(BETWEEN, ""))) return "unsure";
  if (OTHER_DATE.test(`${before} ; ${after}`)) return "unsure";
  if (dates.length > 0 && (MORE_DAYS.test(after) || COUNTS.test(after))) return "unsure";
  return { index: match.index, length: match[0].length, date };
}

function fromDay(word: string, today: string): string {
  const name = word.toLowerCase().replace(/\s+/g, " ");
  if (TODAY.includes(name)) return today;
  if (TOMORROW.includes(name)) return addDays(today, 1);
  const wanted = DAY_NAMES.findIndex((names) => names.includes(name));
  const now = new Date(`${today}T00:00:00Z`).getUTCDay();
  // The next one after today, so the name of today is a week away.
  return addDays(today, (wanted - now + 7) % 7 || 7);
}

// With no year, the next time that day comes. A day that is over or does not exist is left out.
function fromDate([, name, day, year]: RegExpExecArray, today: string): string | undefined {
  const month = MONTHS.findIndex((names) => names.includes(name.toLowerCase())) + 1;
  const on = (year: number) =>
    `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  const thisYear = Number(today.slice(0, 4));
  let date = on(year ? Number(year) : thisYear);
  if (!year && date < today) date = on(thisYear + 1);
  const time = new Date(`${date}T00:00:00Z`);
  const real = !Number.isNaN(time.getTime()) && time.toISOString().slice(0, 10) === date;
  return real && date >= today ? date : undefined;
}

// The text with one part taken out, and the small words that led to it.
function without(text: string, { index, length }: Found, leads: RegExp): string {
  const before = text.slice(0, index).replace(leads, "");
  const after = text.slice(index + length);
  // "Ugma na ang report" is about the report.
  return tidy(hasWords(before) ? `${before} ${after}` : after.replace(/^\s+(?:(?:na|nga|ang)\s+)+/iu, ""));
}

// Closes the gap a part left: spaces, an empty pair of brackets, and marks with nothing to part.
const tidy = (text: string) =>
  text
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/ (?=[,.;:!?)])/g, "")
    .replace(/[,;:](?=[,.;:!?])/g, "")
    .replace(/^[\s,.;:–—-]+|(?:[\s,;:–—-]| #)+$/g, "");

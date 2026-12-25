import { addDays } from "./tasks";

// Finds a due date and a subject in the title of a new task, such as "Lab report Friday
// Biology". It only suggests: when a word can mean two things, it finds nothing.

// Whatever the app's language is, since people mix them. Sunday first. "Linggo" is not here:
// it is also a week.
const DAY_NAMES = [
  ["sunday", "domingo", "dominggo"],
  ["monday", "lunes"],
  ["tuesday", "martes"],
  ["wednesday", "miyerkules", "miyerkoles", "mierkoles"],
  ["thursday", "huwebes"],
  ["friday", "biyernes"],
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
// With one of these before it, a day is another one, or not the day the task is due.
const NOT_THAT_DAY = [
  "next", "last", "every", "before", "after", "since", "from",
  "sunod", "sunod nga", "matag", "kada", "una sa", "human sa", "gikan sa",
  "susunod na", "nakaraang", "tuwing", "bago", "pagkatapos ng", "mula",
];
// These go away with the day or the subject they lead to.
const LEADS = ["due", "deadline", "on", "by", "this", "in", "for", "sa", "ng", "og", "para", "karong", "ngayong"];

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
const whole = (inside: string) => new RegExp(START + inside + END, "giu");

const DAY = whole(oneOf([...TODAY, ...TOMORROW, ...DAY_NAMES.flat()]));
// "Dec 28", "December 28th" or "Dec 28, 2026".
const DATE = whole(`(${oneOf(MONTHS.flat())})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?`);
const HAS_UNSURE = new RegExp(whole(oneOf(UNSURE)).source, "iu");
const ENDS_IN_NOT = new RegExp(`${START}${oneOf(NOT_THAT_DAY)}\\s+$`, "iu");
const ENDS_IN_LEADS = new RegExp(`(?:${START}${oneOf(LEADS)}[\\s:]*)+$`, "iu");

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
      title = without(title, day);
    }
  }

  const fits = subjects.flatMap(({ id, name }) => {
    const words = name.normalize("NFC").trim();
    const found = words ? [...title.matchAll(whole(oneOf([words])))] : [];
    return found.length > 0 ? [{ id, found }] : [];
  });
  const subject = fits.length === 1 ? fits[0] : undefined;
  // In the middle, as in "Read Biology notes", the name is part of what the title says.
  const atEdge = subject?.found
    .map((match) => ({ index: match.index, length: match[0].length }))
    .findLast(
      ({ index, length }) =>
        !/[\p{L}\p{N}]/u.test(title.slice(0, index)) ||
        !/[\p{L}\p{N}]/u.test(title.slice(index + length)),
    );
  if (atEdge) title = without(title, atEdge);

  if ((!dueDate && !subject) || !/[\p{L}\p{N}]/u.test(title)) return undefined;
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
  if (all.length > 1 || !date || ENDS_IN_NOT.test(text.slice(0, match.index))) return "unsure";
  // "Dec 28-30", "Dec 28/29" and "Friday/Saturday" are more than one day.
  const after = text.slice(match.index + match[0].length);
  if (/^\s*[-–—/]\s*\d|^\//.test(after)) return "unsure";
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
function without(text: string, { index, length }: Found): string {
  const before = text.slice(0, index).replace(ENDS_IN_LEADS, "");
  return tidy(`${before} ${text.slice(index + length)}`);
}

const tidy = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/ (?=[,.;:!?])/g, "")
    .replace(/^[\s,.;:–—-]+|[\s,;:–—-]+$/g, "");

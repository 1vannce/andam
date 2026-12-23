import { z } from "zod";

// What a study load (certificate of registration) gives for each subject. Only the
// subject lines are read: the student's name, ID, fees and the rest are skipped and
// never kept. The file itself is read in memory and never saved.

const LONG = "Use 40 characters or fewer for each day, time and room.";
const field = (max: number) => z.string().trim().max(max, LONG);

export const meetingSchema = z.object({
  // As written on the study load, such as "MW" or "TTh". The cap is the one the
  // message names, so a refused value is never shorter than the message says.
  days: field(40),
  // Such as "7:30-9:00 AM".
  time: field(40),
  room: field(40),
});
export type Meeting = z.infer<typeof meetingSchema>;

export const MAX_MEETINGS = 4;
export const MAX_SUBJECTS = 20;

// Meetings with nothing typed are left out.
export const scheduleSchema = z
  .array(meetingSchema)
  .transform((meetings) => meetings.filter(({ days, time, room }) => days || time || room))
  .pipe(z.array(meetingSchema).max(MAX_MEETINGS, "Use 4 class times or fewer for each subject."));

// Reads a stored schedule. Anything else reads as none.
export const readSchedule = (value: unknown): Meeting[] =>
  scheduleSchema.catch([]).parse(value ?? []);

export type StudyLoadSubject = {
  code: string;
  name: string;
  units: string;
  meetings: Meeting[];
};

// A subject code at the start of a line, such as "IT 316", "GE-101", "PC 316L",
// "PATHFit 1", "NSTP-CWTS 1", "GE ELEC 2" or "BIO-A 101", after a row number if there
// is one.
const CODE =
  /^(?:\d{1,2}[.)]?\s+)?([A-Za-z]{2,8}(?:-[A-Z]{1,6}| [A-Z]{2,6})?[ -]?\d{1,4}[A-Za-z]?)(?=\s|$)\s*/;
// Some schools put the section before the subject code, as in "AB123 GE-ABC" or
// "AB123 IT 316L". Their header says so, and there a code may have no number, or start
// with one letter, as in "K MAJOR 2". A second
// code after a slash, as in "ED 101/EDUC-A1", is left out.
const SECTION_HEADER = /^section\s+subject\b/i;
const SECTION_CODE =
  /^\S*\d\S*\s+((?:(?:[A-Z] (?=[A-Z]{2,6} \d))?[A-Za-z]{2,8}(?:-[A-Z]{1,6}| [A-Z]{2,6})?[ -]?\d{1,4}[A-Za-z]?)|[A-Z]{2,8}-[A-Z]{1,6})(?:\/\S+)?(?=\s|$)\s*/;
// With a description column too, the word after the section is the code whatever its shape,
// such as "QRSTU" on a scan that lost its hyphen, or "XY" when the rest wraps.
const FULL_HEADER = /^section\s+subject\b.*\b(?:description|descriptive|title)\b/i;
const LOOSE_CODE = /^\S*\d\S*\s+([A-Za-z][A-Za-z0-9-]{1,19})(?=\s|$)\s*/;
const STARTS_ROW = /^(?:[A-Za-z]{1,8}-?\d{2,}\S*|\d{1,2}\.)\s/;
const MERIDIEM = "(?:[AP]\\.?M\\.?|NN|NOON)";
// "7:30-9:00 AM", "07:30AM-09:00AM", "7:30 - 9:00" or "0730-0900", and hours alone
// when AM, PM or NN follows: "1-4pm", "8-12nn". A column can cut off the last digit.
const ONE_TIME =
  `(?:(?:\\d{1,2}:\\d{2}|\\d{4})\\s*${MERIDIEM}?\\s*[-–]\\s*(?:\\d{1,2}:\\d{1,2}|\\d{4})(?:\\s*${MERIDIEM}(?![A-Za-z]))?` +
  `|(?<![\\d:.-])\\d{1,2}(?::\\d{2})?(?:\\s*${MERIDIEM})?\\s*[-–]\\s*\\d{1,2}(?::\\d{2})?\\s*${MERIDIEM}(?![A-Za-z]))`;
// After a slash, the column may also have cut off the AM or PM: "8-11am/1-3".
const CUT_TIME = "\\d{1,2}(?::\\d{1,2})?\\s*[-–]\\s*\\d{1,2}(?::\\d{1,2})?(?![\\d:A-Za-z])";
// One class time, or several with slashes, such as "1-4pm/1-3pm".
const TIMES = new RegExp(`${ONE_TIME}(?:\\s*/\\s*(?:${ONE_TIME}|${CUT_TIME}))*`, "gi");
// Days as most schools write them, run together or with slashes: "MWF", "TTh", "M/W",
// or in capitals: "TTH", "SAT". Photos read days with it too (./photo-words.ts).
export const DAY =
  "(?:Mon|MON|Tue|TUE|Tu|TU|Wed|WED|Thu|THU|Th|TH|Fri|FRI|Sat|SAT|Sa|SA|Sun|SUN|Su|SU|M|T|W|F|S)";
// Also a building code when a room number follows, as in "SU 201".
const BUILDING_OR_DAY = /^(?:SU|SA|TH|TU)$/;
const DAYS_BEFORE = new RegExp(`(?:^|\\s)(${DAY}(?:/?${DAY})*)\\s*$`);
// Days in their own column after the time, one group for each time: "F/Sat".
const DAYS_AFTER = new RegExp(`^\\s*(${DAY}(?:/?${DAY})*)(?=\\s|$)`);
// A name that wrapped, such as "Design 1" under "Graphics and". It has the shape of a code, but
// a code alone on its line is in capitals, as in "PATHFit 1", or short, as in "Math 1".
const WRAPPED_NAME = /^[A-Z][a-z]{4,} \d$/;
const UNITS = /(?:^|\s)(\d(?:\.\d{1,2})?)(?=\s|$)/g;
const HEADER = /^(subject\s*code|code|course\s*code)\b/i;
const MONEY = /\b(?:\d{1,3}(?:,\d{3})+|\d{2,})\.\d{2}\b/;
// Units such as "3.00" mean the line is a subject of its own.
const OWN_UNITS = /\s\d\.\d{2}(?=\s|$)/;
// The same with its point lost by the photo reader, at the end or before the days: "300".
const LOST_UNITS = /\s[1-9]00(?=\s|$)/;
// Whole words only, so "Coffee" or "Biofeedback" in a subject's name still reads.
const NOT_A_NAME =
  /\b(?:totals?|units?|fees?|assess(?:ed|ments?)?|tuitions?|amounts?|balances?|signatures?)\b/i;
// A fee or a total, even with units, as in "LIB 1 Library Fee 5.00" or "SUBTOTAL 21".
const FEE_OR_TOTAL = /\b(?:(?:sub)?totals?|fees?|tuitions?)\b/i;
// A line of only such words and numbers, as in "TOTAL 21 6.00".
const onlyNotAName = (line: string) =>
  !/\p{L}/u.test(line.replace(new RegExp(NOT_A_NAME.source, "gi"), " "));

// The room is the first word, or the words up to the first one with a digit, such as
// "NGE 301" or "GYM". What follows, such as an instructor's name, is left out, and so
// is a slash or bar between two class times.
function roomOf(after: string): string {
  const words = after
    .split(/[\s,;]+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word))
    .slice(0, 3);
  const end = words.findIndex((word) => /\d/.test(word));
  return (end >= 0 ? words.slice(0, end + 1) : words.slice(0, 1)).join(" ").slice(0, 40);
}

// Home reads a time only with its minutes, so "8-12nn" becomes "8:00-12:00nn".
const withMinutes = (time: string) =>
  time
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?<![\d:])(\d{1,2})(?![\d:])/g, "$1:00");

// The class times in one "1-4pm/1-3pm" group, with their days and room.
function meetingsOf(times: string, before: string, after: string): Meeting[] {
  const each = times.split("/");
  const lead = before.replace(/[/|]\s*$/, "").match(DAYS_BEFORE);
  const found = lead ? null : after.match(DAYS_AFTER);
  // After the time, "SU", "SA", "TH" or "TU" before a room number is a room, as in "SU 201",
  // "TH 105A" or "SA 2-01". "TTH RM101" or "SAT GYM2" is still days.
  const building =
    found &&
    BUILDING_OR_DAY.test(found[1]) &&
    /^\s+\d[\w-]*(?=[\s,;]|$)/.test(after.slice(found[0].length));
  const trail = building ? null : found;
  const days = lead?.[1] ?? trail?.[1] ?? "";
  // "F/Sat" with two times is one day for each. Otherwise every time has all of them.
  const split = days.split("/");
  const paired = each.length > 1 && split.length === each.length;
  const rest = after.slice(trail?.[0].length ?? 0);
  // The next meeting's days are not part of this room.
  const room = roomOf(rest.replace(new RegExp(`(?:^|\\s)${DAY}(?:/?${DAY})*\\s*[/|]?\\s*$`), ""));
  return each.map((time, n) => ({
    days: paired ? split[n] : days,
    time: withMinutes(time),
    room,
  }));
}

function readLine(line: string, pattern: RegExp): StudyLoadSubject | undefined {
  const code = line.match(pattern);
  if (!code) return undefined;
  let rest = line.slice(code[0].length);
  const times = [...rest.matchAll(TIMES)];
  // A fee, a total or a signature line with no class time is not a subject. Units such
  // as "3.00" still make it one, as in "Assessment of Learning 3.00", unless the rest of
  // the line is such words too.
  const notASubject =
    MONEY.test(rest) ||
    FEE_OR_TOTAL.test(line) ||
    (NOT_A_NAME.test(line) && (!OWN_UNITS.test(line) || onlyNotAName(line)));
  if (times.length === 0 && notASubject) return undefined;

  const meetings = times.flatMap((time, n) => {
    const start = n === 0 ? 0 : times[n - 1].index! + times[n - 1][0].length;
    return meetingsOf(
      time[0],
      rest.slice(start, time.index),
      rest.slice(time.index! + time[0].length, times[n + 1]?.index ?? rest.length),
    );
  });
  if (times.length > 0) {
    const first = rest.slice(0, times[0].index);
    const days = first.match(DAYS_BEFORE);
    rest = days ? first.slice(0, first.length - days[0].length) : first;
  }
  // The units are the last lone number before the schedule.
  const units = [...rest.matchAll(UNITS)].at(-1);
  const name = (units ? rest.slice(0, units.index) : rest).replace(/\s+/g, " ").trim();
  return {
    code: code[1].replace(/\s+/g, " ").toUpperCase(),
    name: name.slice(0, 80),
    units: units ? units[1] : "",
    meetings: meetings.slice(0, MAX_MEETINGS),
  };
}

const sameMeeting = (a: Meeting, b: Meeting) =>
  a.days === b.days && a.time === b.time && a.room === b.room;

function addMeetings(into: StudyLoadSubject, meetings: Meeting[]) {
  for (const meeting of meetings) {
    if (into.meetings.length >= MAX_MEETINGS) return;
    if (!into.meetings.some((m) => sameMeeting(m, meeting))) into.meetings.push(meeting);
  }
}

// A lecture joined with its lab is the whole subject, so "(LEC)" no longer fits.
const PART = /\s*\((lec|lab)\)$/i;
const withoutPart = (name: string) => name.replace(PART, "");

// The same but for a letter or two that a photo got wrong.
const isAlmost = (a: string, b: string) =>
  a.length === b.length &&
  a.replace(/\D/g, "") === b.replace(/\D/g, "") &&
  [...a].filter((letter, i) => letter !== b[i]).length <= 2;

// "Kites (LEC)" and "Kites (LAB)" are one subject when their codes have the same number,
// even if a photo gave different letters: "XYZO 4507" and "XYZ-Q 4507L".
function isOtherPart(a: StudyLoadSubject, b: StudyLoadSubject): boolean {
  const [part, other] = [a, b].map(({ name }) => name.match(PART)?.[1].toLowerCase());
  const [number, same] = [a, b].map(({ code }) => code.match(/\d+(?=L?$)/)?.[0]);
  return (
    !!part &&
    !!other &&
    part !== other &&
    !!number &&
    number === same &&
    isAlmost(withoutPart(a.name).toLowerCase(), withoutPart(b.name).toLowerCase())
  );
}

// "XYZ-Q 4507" and "XYZQ4507" are the same code.
const keyOf = (code: string) => code.replace(/[^A-Z0-9]/g, "");
// A code with no number or hyphen may be only a part of it, so two subjects can share it.
const isSameCode = (a: StudyLoadSubject, b: StudyLoadSubject) =>
  keyOf(a.code) === keyOf(b.code) && (/[\d-]/.test(a.code) || a.name === b.name);
const isLabOf = (lab: StudyLoadSubject, { code }: StudyLoadSubject) =>
  lab.code.endsWith("L") && keyOf(lab.code).slice(0, -1) === keyOf(code);

export type StudyLoadReading = {
  subjects: StudyLoadSubject[];
  // Lines among the subjects with a class time or units of their own that gave no
  // subject, as they are in the file. For the screen only.
  unread: string[];
  // Everything ran together into one row, so the list could not be split.
  merged: boolean;
};

// Reads the subjects from a study load's text, as a PDF's text layer or pasted text
// gives it. It cannot know every school's layout, so the user checks every row before
// anything is saved.
export const parseStudyLoad = (text: string): StudyLoadSubject[] => readStudyLoad(text).subjects;

// Whether a line has units or a class time of its own.
const isSchedule = (line: string) => OWN_UNITS.test(line) || line.search(TIMES) >= 0;

export function readStudyLoad(text: string): StudyLoadReading {
  const rows: StudyLoadSubject[] = [];
  const unread: string[] = [];
  let last: StudyLoadSubject | undefined;
  let pattern = CODE;
  let loose = false;
  // From the header, or the first subject, to the total.
  let inList = false;
  let joined = 0;
  const lines = text.split(/\r?\n/).map((raw) => raw.replace(/\s+/g, " ").trim());
  for (const [n, line] of lines.entries()) {
    if (SECTION_HEADER.test(line) && pattern === CODE) {
      pattern = SECTION_CODE;
      // Only a code above the first header is a date or the like, such as "MAY 2031".
      rows.splice(0, rows.length, ...rows.filter((row) => row.name || looksLikeSubject(row)));
    }
    if (FULL_HEADER.test(line)) loose = true;
    if (!line || HEADER.test(line) || SECTION_HEADER.test(line)) {
      if (line) inList = true;
      last = undefined;
      continue;
    }
    const hasOwn = isSchedule(line);
    // Unless the rest of the row is on the next line, as in "Physics 1" above "Mechanics 3.00".
    const next = lines.slice(n + 1).find(Boolean) ?? "";
    const isOwnCode =
      /^[A-Za-z]/.test(next) &&
      isSchedule(next) &&
      !NOT_A_NAME.test(next) &&
      !readLine(next, pattern);
    const isWrapped = !!last?.name && WRAPPED_NAME.test(line) && !isOwnCode;
    const row = isWrapped
      ? undefined
      : readLine(line, pattern) ?? (loose && hasOwn ? readLine(line, LOOSE_CODE) : undefined);
    if (row) {
      rows.push(row);
      inList = true;
      last = row;
      continue;
    }
    if (/^(?:sub)?total\b/i.test(line)) inList = false;
    // A row with its own section can be a subject with "total" or "fee" in its name.
    const isFee =
      MONEY.test(line) ||
      onlyNotAName(line) ||
      (FEE_OR_TOTAL.test(line) && !(loose && STARTS_ROW.test(line)));
    if (inList && !isFee && (hasOwn || LOST_UNITS.test(line))) unread.push(line);
    // A description that wraps goes on with the name of the row just above.
    const wraps =
      last &&
      line.search(TIMES) < 0 &&
      !MONEY.test(line) &&
      !OWN_UNITS.test(line) &&
      !LOST_UNITS.test(line) &&
      !(loose && STARTS_ROW.test(line)) &&
      !NOT_A_NAME.test(line) &&
      /[A-Za-z]/.test(line) &&
      line.length <= 60;
    if (last && wraps && last.name.length + line.length < 80) {
      last.name = `${last.name} ${line}`;
      joined++;
    }
    last = undefined;
  }

  // The same code twice, or a lab such as "IT 316L", joins its subject, in any order.
  const subjects: StudyLoadSubject[] = [];
  for (const row of rows) {
    const isLecture = row.name.match(PART)?.[1].toLowerCase() === "lec";
    const lab = subjects.find((s) => isLabOf(s, row) || (isLecture && isOtherPart(s, row)));
    if (lab) {
      // The lecture came after its lab: the lecture's name, code and units win.
      const meetings = lab.meetings;
      Object.assign(lab, { ...row, name: withoutPart(row.name), meetings: [...row.meetings] });
      addMeetings(lab, meetings);
      continue;
    }
    const into = subjects.find((s) => isSameCode(s, row) || isLabOf(row, s) || isOtherPart(s, row));
    if (into) {
      if (keyOf(into.code) !== keyOf(row.code)) into.name = withoutPart(into.name);
      addMeetings(into, row.meetings);
      continue;
    }
    if (subjects.length < MAX_SUBJECTS) subjects.push({ ...row, meetings: [...row.meetings] });
  }
  const [only, ...more] = subjects;
  const merged =
    !!only &&
    more.length === 0 &&
    !looksLikeSubject(only) &&
    (joined > 0 || unread.length > 0 || LOST_UNITS.test(only.name));
  return { subjects, unread, merged };
}

// Whether a row looks like a real subject: it has a schedule or units. Others start
// unticked on the review screen.
export const looksLikeSubject = (subject: StudyLoadSubject) =>
  subject.meetings.length > 0 || subject.units !== "";

// One line for a schedule, such as "MW 7:30-9:00 AM, NGE 301".
export const describeMeeting = ({ days, time, room }: Meeting) =>
  [[days, time].filter(Boolean).join(" "), room].filter(Boolean).join(", ");

// Words that stay small inside a title, and short ones that are always capitals.
const SMALL = new Set("a an and as at by for from in of on or the to with".split(" "));
const CAPITALS = new Set(["IT", "ICT", "PE", "AI", "UI", "UX", "TLE", "ROTC", "ASEAN", "STEM"]);
const ROMAN = /^(?=[IVX])X{0,3}(?:IX|IV|V?I{0,3})$/;

const isAllCaps = (name: string) => /\p{Lu}{3}/u.test(name) && !/\p{Ll}/u.test(name);

// "ART OF KITES II (LEC)" as "Art of Kites II (Lec)". A name with small letters
// already, codes, Roman numerals and words with no vowels, such as "NSTP", stay as they are.
export function titleCase(name: string): string {
  if (!isAllCaps(name)) return name;
  return name.replace(/[^\s/]+/g, (word, at: number) => {
    if (/\d/.test(word)) return word;
    return word.replace(/\p{L}+(?:['’]\p{L}+)*/gu, (part: string, inWord: number) => {
      if (ROMAN.test(part) || CAPITALS.has(part) || !/[AEIOUYÀ-Ý]/.test(part)) return part;
      const small = part.toLowerCase();
      const isFirst = at + inWord === 0 || /[:.(-]\s*$/.test(name.slice(0, at + inWord));
      return SMALL.has(small) && !isFirst ? small : part[0] + small.slice(1);
    });
  });
}

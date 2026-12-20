import { z } from "zod";

// What a study load (certificate of registration) gives for each subject. Only the
// subject lines are read: the student's name, ID, fees and the rest are skipped and
// never kept. The file itself is read in memory and never saved.

const LONG = "Use 40 characters or fewer for each day, time and room.";
const field = (max: number) => z.string().trim().max(max, LONG);

export const meetingSchema = z.object({
  // As written on the study load, such as "MW" or "TTh".
  days: field(20),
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
// "PATHFit 1", "NSTP-CWTS 1" or "GE ELEC 2", after a row number if there is one.
const CODE =
  /^(?:\d{1,2}[.)]?\s+)?([A-Za-z]{2,8}(?:[ -][A-Z]{2,6})?[ -]?\d{1,4}[A-Za-z]?)(?=\s|$)\s*/;
// "7:30-9:00 AM", "07:30AM-09:00AM", "7:30 - 9:00" or "0730-0900".
const TIME =
  /(?:\d{1,2}:\d{2}|\d{4})\s*(?:[AP]\.?M\.?)?\s*[-–]\s*(?:\d{1,2}:\d{2}|\d{4})\s*(?:[AP]\.?M\.?)?/gi;
// Days as most schools write them, run together or with slashes: "MWF", "TTh", "M/W".
const DAY = "(?:Mon|Tue|Tu|Wed|Thu|Th|Fri|Sat|Sa|Sun|Su|M|T|W|F|S)";
const DAYS_BEFORE = new RegExp(`(?:^|\\s)(${DAY}(?:/?${DAY})*)\\s*$`);
const UNITS = /(?:^|\s)(\d(?:\.\d)?)(?=\s|$)/g;
const HEADER = /^(subject\s*code|code|course\s*code)\b/i;
const MONEY = /\b\d{1,3}(?:,\d{3})*\.\d{2}\b/;
const NOT_A_NAME = /total|units|fee|assess|tuition|amount|balance|signature/i;

// The room is the first word, or the words up to the first one with a digit, such as
// "NGE 301" or "GYM". What follows, such as an instructor's name, is left out.
function roomOf(after: string): string {
  const words = after
    .split(/[\s,;]+/)
    .filter(Boolean)
    .slice(0, 3);
  const end = words.findIndex((word) => /\d/.test(word));
  return (end >= 0 ? words.slice(0, end + 1) : words.slice(0, 1)).join(" ").slice(0, 40);
}

// Lines from a PDF's text, rebuilt from where each piece sits on the page, since a
// school's table can be drawn one column at a time. Pieces at about the same height
// are one line, read left to right.
export function itemsToLines(
  pages: { str: string; x: number; y: number; fontSize: number }[][],
): string {
  return pages
    .map((items) => {
      const rows: { y: number; size: number; items: { str: string; x: number }[] }[] = [];
      for (const item of items) {
        if (!item.str.trim()) continue;
        const row = rows.find(
          (r) => Math.abs(r.y - item.y) <= Math.max(2, Math.min(r.size, item.fontSize) / 2),
        );
        if (row) row.items.push(item);
        else rows.push({ y: item.y, size: item.fontSize, items: [item] });
      }
      return rows
        .sort((a, b) => b.y - a.y)
        .map((row) =>
          row.items
            .sort((a, b) => a.x - b.x)
            .map(({ str }) => str.trim())
            .join(" "),
        )
        .join("\n");
    })
    .join("\n");
}

function readLine(line: string): StudyLoadSubject | undefined {
  const code = line.match(CODE);
  if (!code) return undefined;
  let rest = line.slice(code[0].length);
  const times = [...rest.matchAll(TIME)];
  // A fee, a total or a signature line with no class time is not a subject.
  if (times.length === 0 && (MONEY.test(rest) || NOT_A_NAME.test(line))) return undefined;

  const meetings: Meeting[] = [];
  times.forEach((time, n) => {
    const start = n === 0 ? 0 : times[n - 1].index! + times[n - 1][0].length;
    const before = rest.slice(start, time.index).replace(/[/|]\s*$/, "");
    const nextStart = times[n + 1]?.index ?? rest.length;
    const after = rest.slice(time.index! + time[0].length, nextStart);
    const days = before.match(DAYS_BEFORE);
    meetings.push({
      days: days ? days[1] : "",
      time: time[0].replace(/\s+/g, " ").trim(),
      // The next meeting's days are not part of this room.
      room: roomOf(after.replace(new RegExp(`(?:^|\\s)${DAY}(?:/?${DAY})*\\s*[/|]?\\s*$`), "")),
    });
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

// Reads the subjects from a study load's text, as a PDF's text layer or pasted text
// gives it. It cannot know every school's layout, so the user checks every row before
// anything is saved.
export function parseStudyLoad(text: string): StudyLoadSubject[] {
  const rows: StudyLoadSubject[] = [];
  let last: StudyLoadSubject | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line || HEADER.test(line)) {
      last = undefined;
      continue;
    }
    const row = readLine(line);
    if (row) {
      rows.push(row);
      last = row;
      continue;
    }
    // A description that wraps goes on with the name of the row just above.
    const wraps =
      last &&
      !line.match(TIME) &&
      !MONEY.test(line) &&
      !NOT_A_NAME.test(line) &&
      /[A-Za-z]/.test(line) &&
      line.length <= 60;
    if (last && wraps && last.name.length + line.length < 80) last.name = `${last.name} ${line}`;
    last = undefined;
  }

  // The same code twice, or a lab such as "IT 316L", joins its subject, in any order.
  const subjects: StudyLoadSubject[] = [];
  for (const row of rows) {
    const base = row.code.endsWith("L") ? row.code.slice(0, -1).trim() : row.code;
    const into = subjects.find((s) => s.code === row.code || s.code === base);
    if (into) {
      addMeetings(into, row.meetings);
      continue;
    }
    const lab = subjects.find(
      (s) => s.code.endsWith("L") && s.code.slice(0, -1).trim() === row.code,
    );
    if (lab) {
      // The lecture came after its lab: the lecture's name and code win.
      const meetings = lab.meetings;
      Object.assign(lab, { ...row, meetings: [...row.meetings] });
      addMeetings(lab, meetings);
      continue;
    }
    if (subjects.length < MAX_SUBJECTS) subjects.push({ ...row, meetings: [...row.meetings] });
  }
  return subjects;
}

// Whether a row looks like a real subject: it has a schedule or units. Others start
// unticked on the review screen.
export const looksLikeSubject = (subject: StudyLoadSubject) =>
  subject.meetings.length > 0 || subject.units !== "";

// One line for a schedule, such as "MW 7:30-9:00 AM, NGE 301".
export const describeMeeting = ({ days, time, room }: Meeting) =>
  [[days, time].filter(Boolean).join(" "), room].filter(Boolean).join(", ");

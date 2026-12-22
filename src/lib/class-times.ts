import { type Meeting, scheduleSchema } from "@/lib/study-load";
import { addDays } from "@/lib/tasks";

// Reads the days and time of a class as typed or read from a study load, such as
// "MW" and "7:30-9:00 AM", so Home can show today's classes in order. What is kept
// stays as typed: this only reads it.

// Day words, longest first so "Th" is read before "T" and "Sat" before "S".
// 0 is Sunday, as in Date.getDay(). A lone "S" is Saturday, as most schools write it.
const DAY_WORDS: [string, number][] = [
  ["sunday", 0],
  ["monday", 1],
  ["tuesday", 2],
  ["wednesday", 3],
  ["thursday", 4],
  ["friday", 5],
  ["saturday", 6],
  ["thurs", 4],
  ["thur", 4],
  ["tues", 2],
  ["sun", 0],
  ["mon", 1],
  ["tue", 2],
  ["wed", 3],
  ["thu", 4],
  ["fri", 5],
  ["sat", 6],
  ["su", 0],
  ["tu", 2],
  ["th", 4],
  ["sa", 6],
  ["m", 1],
  ["t", 2],
  ["w", 3],
  ["f", 5],
  ["s", 6],
];

// The days a class meets, Sunday first, or undefined when they cannot be read.
// Reads "MWF", "TTh", "M/W", "Mon, Wed", "Sat", "Daily" and ranges like "M-F".
export function readDays(text: string): number[] | undefined {
  const plain = text.trim().toLowerCase();
  if (!plain) return undefined;
  if (plain === "daily") return [0, 1, 2, 3, 4, 5, 6];
  const found = new Set<number>();
  let rangeFrom: number | undefined;
  let last: number | undefined;
  let at = 0;
  while (at < plain.length) {
    const char = plain[at];
    if (/[\s,/&.]/.test(char)) {
      at += 1;
      continue;
    }
    if (char === "-" || char === "–") {
      if (last === undefined) return undefined;
      rangeFrom = last;
      at += 1;
      continue;
    }
    const word = DAY_WORDS.find(([w]) => plain.startsWith(w, at));
    if (!word) return undefined;
    const day = word[1];
    if (rangeFrom !== undefined) {
      // Monday to Friday, or round the week from Saturday.
      for (let d = rangeFrom; d !== day; d = (d + 1) % 7) found.add(d);
      rangeFrom = undefined;
    }
    found.add(day);
    last = day;
    at += word[0].length;
    // "Mondays", "Weds": a plural "s" after a day word is not Saturday.
    if (word[0].length >= 3 && plain[at] === "s" && !/[a-z]/.test(plain[at + 1] ?? "")) at += 1;
  }
  if (rangeFrom !== undefined || found.size === 0) return undefined;
  return [...found].sort((a, b) => a - b);
}

// One clock time, as minutes after midnight. "0730" is a 24-hour time.
type Clock = { minutes: number; meridiem?: "am" | "pm" };

function readClock(text: string): Clock | undefined {
  const match = text.trim().match(/^(\d{1,2}):?(\d{2})\s*(?:(nn|noon)|([ap])\.?\s*(?:m\.?)?)?$/i);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return undefined;
  // "12:00 NN" is noon, as many study loads write it.
  if (match[3]) return hours === 12 ? { minutes: hours * 60 + minutes, meridiem: "pm" } : undefined;
  const meridiem = match[4] ? (match[4].toLowerCase() === "a" ? "am" : "pm") : undefined;
  if (meridiem && (hours === 0 || hours > 12)) return undefined;
  return { minutes: hours * 60 + minutes, meridiem };
}

function withMeridiem(clock: Clock, meridiem: "am" | "pm"): number {
  const hours = Math.floor(clock.minutes / 60) % 12;
  return (hours + (meridiem === "pm" ? 12 : 0)) * 60 + (clock.minutes % 60);
}

// Classes run from about 7 AM to 9 PM, so a time with no AM or PM from 1:00 to 6:59
// is in the afternoon.
const guess = (minutes: number) =>
  minutes >= 60 && minutes < 7 * 60 ? minutes + 12 * 60 : minutes;

// When a class starts and ends, as minutes after midnight, or undefined when the time
// cannot be read. "7:30-9:00 AM", "11:00-12:30 PM", "1:00 PM-2:30 PM", "0730-0900".
export function readTime(text: string): { start: number; end: number } | undefined {
  const parts = text.split(/\s*[-–]\s*/);
  if (parts.length !== 2) return undefined;
  const from = readClock(parts[0]);
  const to = readClock(parts[1]);
  if (!from || !to) return undefined;

  let start: number;
  let end: number;
  if (from.meridiem && to.meridiem) {
    start = withMeridiem(from, from.meridiem);
    end = withMeridiem(to, to.meridiem);
  } else if (from.meridiem || to.meridiem) {
    // One side marked: "11:00-12:30 PM" starts in the morning, "1:00-2:30 PM" in the
    // afternoon, and "6:00 PM-9:00" ends at night.
    const marked = (from.meridiem ?? to.meridiem)!;
    const other = marked === "pm" ? "am" : "pm";
    if (to.meridiem) {
      end = withMeridiem(to, marked);
      const same = withMeridiem(from, marked);
      start = same <= end ? same : withMeridiem(from, other);
    } else {
      start = withMeridiem(from, marked);
      const same = withMeridiem(to, marked);
      end = same > start ? same : withMeridiem(to, other);
    }
  } else {
    start = guess(from.minutes);
    end = guess(to.minutes);
    // "5:30-8:30" is an evening class.
    if (end <= start && end + 12 * 60 > start && end < 12 * 60) end += 12 * 60;
  }
  if (end <= start) return undefined;
  return { start, end };
}

// Whether a class has a place in the week. One that does not shows on no day.
export const isReadable = ({ days, time }: Meeting) => Boolean(readDays(days) && readTime(time));

// Whether a day with no classes really has none: there are class times, and all can be read.
export function knowsFreeDays(subjects: { schedule: Meeting[] }[]) {
  const times = subjects.flatMap(({ schedule }) => schedule);
  return times.length > 0 && times.every(isReadable);
}

// The week a day is in, Monday first, each with its date and its weekday (0 is Sunday).
export function weekOf(date: string): { date: string; day: number }[] {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const monday = addDays(date, -((weekday + 6) % 7));
  return [1, 2, 3, 4, 5, 6, 0].map((day, i) => ({ date: addDays(monday, i), day }));
}

export type TodayClass = {
  spaceId: string;
  name: string;
  color: string | null;
  time: string;
  room: string;
  start: number;
  end: number;
};

// The classes that meet on a day (0 is Sunday), earliest first. A class whose days
// or time cannot be read is left out, since its place in the day is not known.
export function classesOn(
  day: number,
  subjects: { id: string; name: string; color: string | null; schedule: Meeting[] }[],
): TodayClass[] {
  const list: TodayClass[] = [];
  for (const subject of subjects) {
    for (const meeting of subject.schedule) {
      const days = readDays(meeting.days);
      const time = readTime(meeting.time);
      if (!days?.includes(day) || !time) continue;
      list.push({
        spaceId: subject.id,
        name: subject.name,
        color: subject.color,
        time: meeting.time,
        room: meeting.room,
        ...time,
      });
    }
  }
  return list.sort((a, b) => a.start - b.start || a.name.localeCompare(b.name));
}

// Class times typed by hand on a subject's page. Each one needs days and a time that
// can be read, so it shows on Home. Rows left empty are dropped first.
export const typedScheduleSchema = scheduleSchema.superRefine((meetings, ctx) => {
  for (const { days, time } of meetings) {
    if (!readDays(days)) {
      ctx.addIssue({ code: "custom", message: "Write the days like MWF, TTh or Sat." });
      return;
    }
    if (!readTime(time)) {
      ctx.addIssue({ code: "custom", message: "Write the time like 7:30-9:00 AM." });
      return;
    }
  }
});

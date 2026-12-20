import { z } from "zod";

// What a study load (certificate of registration) gives for each subject. Only the
// subject lines are read: the student's name, ID, fees and the rest are skipped and
// never kept. The file itself is read in memory and never saved.

const field = (max: number) => z.string().trim().max(max);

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

export const scheduleSchema = z.array(meetingSchema).max(MAX_MEETINGS);

// Reads a stored schedule. Anything else reads as none.
export const readSchedule = (value: unknown): Meeting[] =>
  scheduleSchema.catch([]).parse(value ?? []);

export type StudyLoadSubject = {
  code: string;
  name: string;
  units: string;
  meetings: Meeting[];
};

// A subject code at the start of a line, such as "IT 316", "GE-101" or "PC 316L",
// after a row number if there is one.
const CODE = /^(?:\d{1,2}[.)]?\s+)?([A-Z]{2,6}[ -]?\d{1,4}[A-Z]?)\b\s*/;
const TIME = /\d{1,2}:\d{2}\s*(?:[AP]\.?M\.?)?\s*[-–]\s*\d{1,2}:\d{2}\s*(?:[AP]\.?M\.?)?/i;
const UNITS = /(?:^|\s)(\d(?:\.\d)?)(?=\s|$)/;
const HEADER = /^(subject\s*code|code|course\s*code)\b/i;

// Reads the subjects from a study load's text, as a PDF's text layer or pasted text
// gives it. It cannot know every school's layout, so the user checks every row before
// anything is saved.
export function parseStudyLoad(text: string): StudyLoadSubject[] {
  const subjects: StudyLoadSubject[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line || HEADER.test(line)) continue;
    const code = line.match(CODE);
    if (!code) continue;
    let rest = line.slice(code[0].length);

    const time = rest.match(TIME);
    let meeting: Meeting | undefined;
    if (time) {
      const before = rest.slice(0, time.index);
      const after = rest.slice(time.index! + time[0].length).trim();
      // The days come just before the time, as most schools write them (M T W Th F S
      // Su, run together, such as "MWF" or "TTh"), and the room after it.
      const days = before
        .trimEnd()
        .match(/((?:M|Mon|T|Tu|Tue|W|Wed|Th|Thu|F|Fri|S|Sa|Sat|Su|Sun)+)$/);
      meeting = {
        days: days ? days[1] : "",
        time: time[0].replace(/\s+/g, " ").trim(),
        room: after.slice(0, 40),
      };
      rest = days ? before.slice(0, before.trimEnd().length - days[1].length) : before;
    }
    // The units are the last lone number before the schedule.
    const unitsMatches = [...rest.matchAll(new RegExp(UNITS.source, "g"))];
    const units = unitsMatches.at(-1);
    const name = (units ? rest.slice(0, units.index) : rest).trim();
    const subject: StudyLoadSubject = {
      code: code[1].replace(/\s+/g, " "),
      name: name.slice(0, 80),
      units: units ? units[1] : "",
      meetings: meeting ? [meeting] : [],
    };

    // A lab row, such as "IT 316L", joins its lecture as another meeting.
    const lecture = subjects.find(
      (s) => subject.code.endsWith("L") && s.code === subject.code.slice(0, -1).trim(),
    );
    const same = subjects.find((s) => s.code === subject.code);
    const into = lecture ?? same;
    if (into) {
      if (into.meetings.length < MAX_MEETINGS) into.meetings.push(...subject.meetings);
      continue;
    }
    if (subjects.length < MAX_SUBJECTS) subjects.push(subject);
  }
  return subjects;
}

// One line for a schedule, such as "MW 7:30-9:00 AM, NGE 301".
export const describeMeeting = ({ days, time, room }: Meeting) =>
  [[days, time].filter(Boolean).join(" "), room].filter(Boolean).join(", ");

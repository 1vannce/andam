import { expect, test } from "vitest";
import { describeMeeting, parseStudyLoad, readSchedule } from "./study-load";

const load = `Cebu Sample University
Name: SAMPLE, STUDENT    ID No.: 0000000
Subject Code Description Units Days Time Room
IT 316 Systems Integration and Architecture 3 MW 7:30-9:00 AM NGE 301
IT 316L Systems Integration Lab 1 F 1:00-4:00 PM CL 2
GE 101 Understanding the Self 3 TTh 10:30-12:00 PM RM 204
2. PE 3 Physical Activities 2.0 S 8:00-10:00 AM GYM
Total Units 9
Tuition Fee 12,000.00`;

test("reads each subject's name and when and where it meets", () => {
  const subjects = parseStudyLoad(load);
  expect(subjects.map(({ code, name, units }) => [code, name, units])).toEqual([
    ["IT 316", "Systems Integration and Architecture", "3"],
    ["GE 101", "Understanding the Self", "3"],
    ["PE 3", "Physical Activities", "2.0"],
  ]);
  expect(subjects[1].meetings).toEqual([{ days: "TTh", time: "10:30-12:00 PM", room: "RM 204" }]);
});

test("a lab row joins its lecture as another meeting", () => {
  const [it] = parseStudyLoad(load);
  expect(it.meetings).toEqual([
    { days: "MW", time: "7:30-9:00 AM", room: "NGE 301" },
    { days: "F", time: "1:00-4:00 PM", room: "CL 2" },
  ]);
});

test("skips the name, ID, totals and fees", () => {
  const text = JSON.stringify(parseStudyLoad(load));
  expect(text).not.toContain("SAMPLE");
  expect(text).not.toContain("0000000");
  expect(text).not.toContain("12,000");
});

test("a subject with no schedule is still read", () => {
  expect(parseStudyLoad("CC 316 Application Development 3")).toEqual([
    { code: "CC 316", name: "Application Development", units: "3", meetings: [] },
  ]);
});

test("text with no subject lines gives nothing", () => {
  expect(parseStudyLoad("")).toEqual([]);
  expect(parseStudyLoad("Hello\nThis is not a study load")).toEqual([]);
});

test("a stored schedule reads safely, and a meeting reads as one line", () => {
  expect(readSchedule(null)).toEqual([]);
  expect(readSchedule("nope")).toEqual([]);
  expect(describeMeeting({ days: "MW", time: "7:30-9:00 AM", room: "NGE 301" })).toBe(
    "MW 7:30-9:00 AM, NGE 301",
  );
  expect(describeMeeting({ days: "", time: "", room: "GYM" })).toBe("GYM");
});

import { expect, test } from "vitest";
import { classesOn, readDays, readTime, typedScheduleSchema, weekOf } from "./class-times";

test("reads days as schools write them", () => {
  expect(readDays("MWF")).toEqual([1, 3, 5]);
  expect(readDays("TTh")).toEqual([2, 4]);
  expect(readDays("TTH")).toEqual([2, 4]);
  expect(readDays("MTh")).toEqual([1, 4]);
  expect(readDays("TuTh")).toEqual([2, 4]);
  expect(readDays("M/W")).toEqual([1, 3]);
  expect(readDays("Mon, Wed")).toEqual([1, 3]);
  expect(readDays("Sat")).toEqual([6]);
  expect(readDays("S")).toEqual([6]);
  expect(readDays("Su")).toEqual([0]);
  expect(readDays("Thursday")).toEqual([4]);
  expect(readDays("M-F")).toEqual([1, 2, 3, 4, 5]);
  expect(readDays("Mon - Sat")).toEqual([1, 2, 3, 4, 5, 6]);
  expect(readDays("daily")).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(readDays("Mondays")).toEqual([1]);
  expect(readDays("Fridays")).toEqual([5]);
  expect(readDays("Weds")).toEqual([3]);
  expect(readDays("Thur")).toEqual([4]);
  expect(readDays("FriSat")).toEqual([5, 6]);
  expect(readDays("Wed S")).toEqual([3, 6]);
});

test("does not guess days it cannot read", () => {
  expect(readDays("")).toBeUndefined();
  expect(readDays("TBA")).toBeUndefined();
  expect(readDays("M-")).toBeUndefined();
  expect(readDays("-W")).toBeUndefined();
  expect(readDays("Room 3")).toBeUndefined();
});

test("reads class times", () => {
  expect(readTime("7:30-9:00 AM")).toEqual({ start: 450, end: 540 });
  expect(readTime("07:30AM-09:00AM")).toEqual({ start: 450, end: 540 });
  expect(readTime("11:00-12:30 PM")).toEqual({ start: 660, end: 750 });
  expect(readTime("1:00-2:30 PM")).toEqual({ start: 780, end: 870 });
  expect(readTime("10:30 AM - 1:30 PM")).toEqual({ start: 630, end: 810 });
  expect(readTime("12:00-1:30 PM")).toEqual({ start: 720, end: 810 });
  expect(readTime("0730-0900")).toEqual({ start: 450, end: 540 });
  expect(readTime("1300-1430")).toEqual({ start: 780, end: 870 });
  expect(readTime("1:00-2:30")).toEqual({ start: 780, end: 870 });
  expect(readTime("7:30 a.m. - 9:00 a.m.")).toEqual({ start: 450, end: 540 });
  expect(readTime("6:00 PM-9:00")).toEqual({ start: 1080, end: 1260 });
  expect(readTime("11:00 AM-1:00")).toEqual({ start: 660, end: 780 });
  expect(readTime("5:30-8:30")).toEqual({ start: 1050, end: 1230 });
  expect(readTime("10:30-12:00 NN")).toEqual({ start: 630, end: 720 });
  expect(readTime("12:00 NN-1:30 PM")).toEqual({ start: 720, end: 810 });
});

test("does not guess times it cannot read", () => {
  expect(readTime("")).toBeUndefined();
  expect(readTime("TBA")).toBeUndefined();
  expect(readTime("7:30")).toBeUndefined();
  expect(readTime("9:00-7:30 AM")).toBeUndefined();
  expect(readTime("25:00-26:00")).toBeUndefined();
  expect(readTime("3:00 NN-4:00 PM")).toBeUndefined();
});

test("lists one day's classes in order and leaves out the unreadable", () => {
  const subjects = [
    {
      id: "a",
      name: "Radio Basics 2",
      color: "blue",
      schedule: [
        { days: "TTh", time: "1:00-2:30 PM", room: "NGE 301" },
        { days: "S", time: "8:00-11:00 AM", room: "Lab 2" },
      ],
    },
    {
      id: "b",
      name: "Ethics",
      color: null,
      schedule: [
        { days: "TTh", time: "7:30-9:00 AM", room: "" },
        { days: "TBA", time: "9:00-10:00 AM", room: "" },
      ],
    },
  ];
  expect(classesOn(2, subjects).map((c) => [c.name, c.time, c.room])).toEqual([
    ["Ethics", "7:30-9:00 AM", ""],
    ["Radio Basics 2", "1:00-2:30 PM", "NGE 301"],
  ]);
  expect(classesOn(6, subjects).map((c) => c.room)).toEqual(["Lab 2"]);
  expect(classesOn(0, subjects)).toEqual([]);
});

test("class times typed by hand must be readable", () => {
  const ok = typedScheduleSchema.safeParse([
    { days: "MW", time: "7:30-9:00 AM", room: "NGE 301" },
    { days: "", time: "", room: "" },
  ]);
  expect(ok.data).toEqual([{ days: "MW", time: "7:30-9:00 AM", room: "NGE 301" }]);
  expect(
    typedScheduleSchema.safeParse([{ days: "TBA", time: "7:30-9:00 AM", room: "" }]).error
      ?.issues[0].message,
  ).toBe("Write the days like MWF, TTh or Sat.");
  expect(
    typedScheduleSchema.safeParse([{ days: "MW", time: "morning", room: "" }]).error?.issues[0]
      .message,
  ).toBe("Write the time like 7:30-9:00 AM.");
  expect(typedScheduleSchema.safeParse([{ days: "", time: "", room: "Gym" }]).success).toBe(false);
});

test("a week runs Monday to Sunday, over the end of a month and a year", () => {
  const dates = (date: string) => weekOf(date).map((day) => day.date.slice(5));
  const newYear = ["12-28", "12-29", "12-30", "12-31", "01-01", "01-02", "01-03"];
  expect(dates("2026-12-28")).toEqual(newYear);
  expect(dates("2027-01-01")).toEqual(newYear);
  // Sunday is the last day of its week. Just after its midnight, the next one starts.
  expect(dates("2027-01-03")).toEqual(newYear);
  expect(dates("2027-01-04")[0]).toBe("01-04");
  expect(weekOf("2027-01-01").map(({ day }) => day)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  // The weekday beside each date is its own.
  for (const { date, day } of weekOf("2028-02-29")) {
    expect(new Date(`${date}T00:00:00Z`).getUTCDay()).toBe(day);
  }
});

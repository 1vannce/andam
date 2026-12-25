import { describe, expect, test } from "vitest";
import { taskFromText } from "./task-from-text";

const FRIDAY = "2026-12-25";
const biology = { id: "bio", name: "Biology" };
const subjects = [biology, { id: "chem", name: "Chemistry 1" }];
const read = (text: string, today: string | undefined = FRIDAY) => taskFromText(text, today, subjects);
const day = (text: string, today = FRIDAY) => read(`Lab report ${text}`, today);

test("a title, a day and a subject, in any order", () => {
  const found = { title: "Lab report", dueDate: "2027-01-01", spaceId: "bio" };
  for (const text of [
    "Lab report Friday Biology",
    "Lab report Biology Friday",
    "Biology: Lab report, Friday",
    "Friday Lab report for biology",
    "  Lab report due on FRIDAY   in BIOLOGY ",
  ]) {
    expect(read(text), text).toEqual(found);
  }
});

describe("the day words of each language", () => {
  test.each([
    // English
    ["today", "2026-12-25"],
    ["tomorrow", "2026-12-26"],
    ["Saturday", "2026-12-26"],
    ["Sunday", "2026-12-27"],
    ["Monday", "2026-12-28"],
    ["Tuesday", "2026-12-29"],
    ["Wednesday", "2026-12-30"],
    ["Thursday", "2026-12-31"],
    ["this Friday", "2027-01-01"],
    // Bisaya
    ["karong adlawa", "2026-12-25"],
    ["ugma", "2026-12-26"],
    ["sa Sabado", "2026-12-26"],
    ["Domingo", "2026-12-27"],
    ["karong Lunes", "2026-12-28"],
    // Tagalog
    ["ngayong araw", "2026-12-25"],
    ["bukas", "2026-12-26"],
    ["Martes", "2026-12-29"],
    ["sa Miyerkules", "2026-12-30"],
    ["ngayong Huwebes", "2026-12-31"],
    ["Biyernes", "2027-01-01"],
  ])("%s", (text, dueDate) => {
    expect(day(text)).toEqual({ title: "Lab report", dueDate, spaceId: null });
  });
});

test("the name of today is the one a week from now", () => {
  expect(day("Friday", "2026-03-06")?.dueDate).toBe("2026-03-13");
  expect(day("Biyernes", "2026-03-06")?.dueDate).toBe("2026-03-13");
});

test("a date with a month, also past the end of the year", () => {
  expect(day("Dec 28")?.dueDate).toBe("2026-12-28");
  expect(day("December 28th")?.dueDate).toBe("2026-12-28");
  expect(day("Disyembre 28")?.dueDate).toBe("2026-12-28");
  expect(day("Dec 25")?.dueDate).toBe("2026-12-25");
  expect(day("due Jan 5")?.dueDate).toBe("2027-01-05");
  expect(day("Enero 5")?.dueDate).toBe("2027-01-05");
  expect(day("Dec 28, 2027")).toEqual({ title: "Lab report", dueDate: "2027-12-28", spaceId: null });
  expect(day("Dec 28,2027")).toEqual({ title: "Lab report", dueDate: "2027-12-28", spaceId: null });
  expect(day("tomorrow", "2026-12-31")?.dueDate).toBe("2027-01-01");
  expect(day("Friday", "2026-12-31")?.dueDate).toBe("2027-01-01");
  expect(day("May 5")?.dueDate).toBe("2027-05-05");
});

test("nothing when a day can mean something else", () => {
  for (const text of [
    "linggo", "sa Linggo", "karon", "ngayon", "Friday karon",
    "next Friday", "every Monday", "before Friday", "sunod nga Lunes", "tuwing Martes", "bago Biyernes",
    "Monday or Tuesday", "Friday Dec 28", "Dec 28-30", "Dec 28 - 30", "Friday/Saturday",
    "Feb 30", "Feb 29", "Dec 20, 2026",
    "Friday next week", "Biyernes sa susunod na semana", "Biyernes sunod", "every other Friday",
    "noong Lunes", "niadtong Lunes", "sunod na Lunes", "until Friday", "hanggang Biyernes",
    "Monday 4 Jan", "Monday 01/04", "Dec 28 to 30", "Dec 28, 30", "Dec 28 or 29", "Dec 30, 1896",
    "Good Friday", "with Mr. Domingo",
    // A small word between the warning and the day.
    "before this Friday", "bago ang Biyernes", "hangtod karong Biyernes", "not due tomorrow", "until the Friday",
    "dili ugma", "hindi bukas", "Dec 5 ka pahina",
    "Monday-Friday", "today's lesson", "Fridays", "Dec 281", "28",
  ]) {
    expect(day(text), text).toBeUndefined();
  }
  // Unsure of the day, so not the subject alone either.
  expect(read("Lab report karon Biology")).toBeUndefined();
  // "may" is "there is" in Bisaya and Tagalog.
  expect(read("Essay nga may 5 ka pahina")).toBeUndefined();
  expect(read("May 5 pages na essay")).toBeUndefined();
});

test("a subject only by whole words, and only when one fits", () => {
  expect(read("Quiz Chemistry 1")).toEqual({ title: "Quiz", dueDate: null, spaceId: "chem" });
  expect(read("Quiz Chemistry 12")).toBeUndefined();
  expect(read("Read about microbiology")).toBeUndefined();

  const two = [biology, { id: "lab", name: "Biology Lab" }];
  expect(taskFromText("Quiz Biology Lab", FRIDAY, two)).toBeUndefined();
  // The day is still sure, and the title keeps the words that could be either.
  expect(taskFromText("Quiz Biology Lab Monday", FRIDAY, two)).toEqual({
    title: "Quiz Biology Lab",
    dueDate: "2026-12-28",
    spaceId: null,
  });
  expect(taskFromText("Quiz Biology", FRIDAY, [biology, { id: "2", name: "biology" }])).toBeUndefined();
  // "IT" is also a word, so only in capitals.
  const it = [{ id: "it", name: "IT" }];
  expect(taskFromText("Finish it tomorrow", FRIDAY, it)).toEqual({
    title: "Finish it",
    dueDate: "2026-12-26",
    spaceId: null,
  });
  expect(taskFromText("Print it", FRIDAY, it)).toBeUndefined();
  expect(taskFromText("Quiz IT tomorrow", FRIDAY, it)?.spaceId).toBe("it");
  expect(taskFromText("Quiz C++ Monday", FRIDAY, [{ id: "c", name: "C++" }])?.spaceId).toBe("c");
});

test("a subject in the middle of the title stays in it", () => {
  expect(read("Read Biology notes tomorrow")).toEqual({
    title: "Read Biology notes",
    dueDate: "2026-12-26",
    spaceId: "bio",
  });
});

test("nothing with no day and no subject, or with no title left", () => {
  for (const text of ["", "Lab report", "Friday", "Biology", "Biology, due Friday", "Dec 28 Biology."]) {
    expect(read(text), text).toBeUndefined();
  }
});

test("what is not asked for stays in the title", () => {
  expect(taskFromText("Lab report Friday Biology", undefined, subjects)).toEqual({
    title: "Lab report Friday",
    dueDate: null,
    spaceId: "bio",
  });
  expect(taskFromText("Lab report Friday Biology", FRIDAY, [])).toEqual({
    title: "Lab report Biology",
    dueDate: "2027-01-01",
    spaceId: null,
  });
});

test("the words that are left still make a title", () => {
  const title = (text: string) => read(text)?.title;
  // Words that only look like they lead to the day or the subject.
  expect(title("Turn in Friday")).toBe("Turn in");
  expect(title("Log in tomorrow")).toBe("Log in");
  expect(title("Read about Biology Monday")).toBe("Read about Biology");
  expect(title("Report on Biology")).toBe("Report on Biology");
  expect(title("Basahin tungkol sa Biology")).toBe("Basahin tungkol sa Biology");
  expect(title("Biology and Math quiz bukas")).toBe("Biology and Math quiz");
  expect(title("Ugma na ang report")).toBe("report");
  // Marks that were around them.
  expect(title("Print notes (due Friday)")).toBe("Print notes");
  expect(title("Quiz Friday, Biology.")).toBe("Quiz.");
  expect(title("Print 2 copies, Friday, blue ink")).toBe("Print 2 copies, blue ink");
  expect(title("Program in C# Friday")).toBe("Program in C#");
  expect(title("Lab report, by Friday!")).toBe("Lab report!");
  expect(title("Review notes, due Friday?")).toBe("Review notes?");
  // A name before "by" is not the name of a day.
  expect(title("Talk to Prof by Friday")).toBe("Talk to Prof");
  // Numbers that are not another day.
  expect(read("Quiz Friday, 10 items")?.dueDate).toBe("2027-01-01");
  expect(read("Week 5 essay Dec 28 at 5pm")).toMatchObject({ title: "Week 5 essay at 5pm", dueDate: "2026-12-28" });
  expect(read("Quiz Dec 28, 5pm")?.dueDate).toBe("2026-12-28");
});

test("a long title does not slow the typing", () => {
  const start = performance.now();
  for (const part of ["due on ", "sa ng ", "( ) ", ", ", "ang na ", "Dec 2 "]) {
    read(part.repeat(200).slice(0, 200));
    read(`x ${part.repeat(200).slice(0, 180)} Friday Biology`);
  }
  expect(performance.now() - start).toBeLessThan(500);
});

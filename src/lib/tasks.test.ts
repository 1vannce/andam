import { afterEach, expect, test, vi } from "vitest";
import { today } from "./day";
import { addDays, dueSoon, filterTasks, formatShortDay, isOverdue, sortTasks, type Task } from "./tasks";

const task = (changes: Partial<Task>): Task => ({
  id: "1",
  title: "Read",
  spaceId: null,
  dueDate: null,
  status: "todo",
  ...changes,
});

afterEach(() => vi.unstubAllEnvs());

test("today is the day where the user is, not the server's UTC day", () => {
  const now = new Date("2026-12-31T17:30:00Z");
  vi.stubEnv("TZ", "Asia/Manila");
  expect(today(now)).toBe("2027-01-01");
  vi.stubEnv("TZ", "America/Los_Angeles");
  expect(today(now)).toBe("2026-12-31");
});

test("only an unfinished task from before today is overdue", () => {
  const today = "2026-12-17";
  expect(isOverdue(task({ dueDate: "2026-12-16" }), today)).toBe(true);
  expect(isOverdue(task({ dueDate: "2026-12-16", status: "doing" }), today)).toBe(true);
  expect(isOverdue(task({ dueDate: "2026-12-16", status: "done" }), today)).toBe(false);
  expect(isOverdue(task({ dueDate: "2026-12-17" }), today)).toBe(false);
  expect(isOverdue(task({ dueDate: null }), today)).toBe(false);
});

test("sorts by due date, with undated tasks last", () => {
  const sorted = sortTasks([
    task({ title: "none" }),
    task({ title: "later", dueDate: "2027-01-02" }),
    task({ title: "b", dueDate: "2026-12-18" }),
    task({ title: "a", dueDate: "2026-12-18" }),
  ]);
  expect(sorted.map(({ title }) => title)).toEqual(["a", "b", "later", "none"]);
});

test("shows the same day in every time zone", () => {
  for (const zone of ["Asia/Manila", "America/Los_Angeles", "UTC"]) {
    vi.stubEnv("TZ", zone);
    expect(formatShortDay("2026-12-31", "2026-12-17")).toBe("Thu, Dec 31");
    expect(formatShortDay("2027-01-01", "2026-12-17")).toBe("Fri, Jan 1, 2027");
  }
});

test("a day can be counted from another, past the end of a month or year", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
});

test("the next thing due is the soonest day from today to a week from now", () => {
  const due = (title: string, dueDate: string) => ({ title, dueDate });
  const tasks = [
    due("Late", "2026-12-19"),
    due("Read", "2026-12-22"),
    due("Lab", "2026-12-22"),
    due("Essay", "2026-12-27"),
    due("Exam", "2027-01-10"),
  ];
  expect(dueSoon(tasks, "2026-12-20")).toEqual({
    date: "2026-12-22",
    tasks: [due("Lab", "2026-12-22"), due("Read", "2026-12-22")],
  });
  // The last day of the week counts, the one after does not.
  expect(dueSoon([due("Essay", "2026-12-27")], "2026-12-20")?.date).toBe("2026-12-27");
  expect(dueSoon([due("Essay", "2026-12-28")], "2026-12-20")).toBeUndefined();
  expect(dueSoon([due("Late", "2026-12-19")], "2026-12-20")).toBeUndefined();
});

test("the task list can show the next 7 days or what is late", () => {
  const tasks = [
    task({ title: "Late", dueDate: "2026-12-19" }),
    task({ title: "Today", dueDate: "2026-12-20" }),
    task({ title: "Last day", dueDate: "2026-12-27" }),
    task({ title: "After", dueDate: "2026-12-28" }),
    task({ title: "No date" }),
  ];
  const titles = (filter: "all" | "week" | "late") =>
    filterTasks(tasks, filter, "2026-12-20").map(({ title }) => title);
  expect(titles("all")).toHaveLength(5);
  expect(titles("week")).toEqual(["Today", "Last day"]);
  expect(titles("late")).toEqual(["Late"]);
});

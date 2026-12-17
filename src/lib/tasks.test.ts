import { afterEach, expect, test, vi } from "vitest";
import { formatDay, isOverdue, localDate, sortTasks, type Task } from "./tasks";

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
  expect(localDate(now)).toBe("2027-01-01");
  vi.stubEnv("TZ", "America/Los_Angeles");
  expect(localDate(now)).toBe("2026-12-31");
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
    expect(formatDay("2026-12-31", "2026-12-17")).toBe("Thu, Dec 31");
    expect(formatDay("2027-01-01", "2026-12-17")).toBe("Fri, Jan 1, 2027");
  }
});

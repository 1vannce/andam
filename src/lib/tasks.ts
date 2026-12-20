import type { TASK_STATUSES } from "@/db/schema";

export type TaskStatus = (typeof TASK_STATUSES)[number];

// Dates are "2026-12-31" text, a day on the user's calendar with no time zone.
// As text they also compare in the right order.
export type Task = {
  id: string;
  title: string;
  spaceId: string | null;
  dueDate: string | null;
  status: TaskStatus;
};

// The day it is for the person holding this device. Not `toISOString`, which is UTC.
export function localDate(now = new Date()): string {
  const two = (part: number) => String(part).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export const isOverdue = (task: Task, today: string) =>
  task.status !== "done" && task.dueDate !== null && task.dueDate < today;

// Earliest due date first, then tasks with no date, each by title.
export const sortTasks = (tasks: Task[]): Task[] =>
  tasks.toSorted(
    (a, b) =>
      (a.dueDate ?? "9999-99").localeCompare(b.dueDate ?? "9999-99") ||
      a.title.localeCompare(b.title),
  );

// The day so many days after a "2026-12-31" one.
export function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

// The next day something is due, from today to a week from now, with everything due
// that day. Late tasks are not in it. `tasks` are unfinished ones with a date.
export function dueSoon<T extends { title: string; dueDate: string }>(
  tasks: T[],
  today: string,
): { date: string; tasks: T[] } | undefined {
  const last = addDays(today, 7);
  const date = tasks
    .map(({ dueDate }) => dueDate)
    .filter((dueDate) => dueDate >= today && dueDate <= last)
    .toSorted()[0];
  if (!date) return undefined;
  return {
    date,
    tasks: tasks
      .filter(({ dueDate }) => dueDate === date)
      .toSorted((a, b) => a.title.localeCompare(b.title)),
  };
}

// What the Tasks page can show. "week" is from today to a week from now.
export const TASK_FILTERS = ["all", "week", "late"] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number];

export function filterTasks(tasks: Task[], filter: TaskFilter, today: string): Task[] {
  if (filter === "all") return tasks;
  if (filter === "late") return tasks.filter((task) => isOverdue(task, today));
  const last = addDays(today, 7);
  return tasks.filter(
    ({ dueDate }) => dueDate !== null && dueDate >= today && dueDate <= last,
  );
}

// Short day and month names for Bisaya and Tagalog. Browsers do not all know these
// languages, so the server and the browser could write the same date differently.
export type DayNames = { days: readonly string[]; months: readonly string[] };

// "Thu, Dec 31", with the year only when it is another one. UTC on both sides keeps the day.
// With `names`, the same shape in that language, such as "Huw, Dis 31".
export function formatDay(date: string, today?: string, names?: DayNames): string {
  const day = new Date(`${date}T00:00:00Z`);
  const otherYear = today !== undefined && date.slice(0, 4) !== today.slice(0, 4);
  if (names) {
    const text = `${names.days[day.getUTCDay()]}, ${names.months[day.getUTCMonth()]} ${day.getUTCDate()}`;
    return otherYear ? `${text}, ${day.getUTCFullYear()}` : text;
  }
  return day.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: otherYear ? "numeric" : undefined,
  });
}

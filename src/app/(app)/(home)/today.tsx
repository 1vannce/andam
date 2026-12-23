import { and, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { cache } from "react";
import { queryAsUser } from "@/db";
import { spaces, tasks } from "@/db/schema";
import { readSchedule } from "@/lib/study-load";
import { today } from "@/lib/day";
import { addDays } from "@/lib/tasks";
import { DueView } from "./due-view";
import { TodayCounts } from "./today-date";
import { TodayView } from "./today-view";

// Everything the greeting, Today and Due could need. Which day it is, is known only in the browser, so the
// browser picks today's classes and tasks from this. Read once for all three below.
const loadToday = cache(() =>
  queryAsUser(async (tx) => {
    const subjects = await tx.query.spaces.findMany({
      columns: { id: true, name: true, color: true, schedule: true },
      where: and(isNull(spaces.archivedAt), isNotNull(spaces.schedule)),
    });
    // Any subject at all, also one with no class times.
    const first = await tx.query.spaces.findFirst({
      columns: { id: true },
      where: isNull(spaces.archivedAt),
    });
    const dated = await tx
      .select({
        id: tasks.id,
        title: tasks.title,
        dueDate: tasks.dueDate,
        subject: spaces.name,
      })
      .from(tasks)
      .leftJoin(spaces, eq(spaces.id, tasks.spaceId))
      .where(and(ne(tasks.status, "done"), isNotNull(tasks.dueDate)));
    return {
      hasSubjects: first !== undefined,
      subjects: subjects.map((subject) => ({
        ...subject,
        schedule: readSchedule(subject.schedule),
      })),
      tasks: dated.map(({ dueDate, ...task }) => ({ ...task, dueDate: dueDate! })),
    };
  }),
);

// The next thing due, and what is late. Tasks far from due are left out here, so no
// shape is held for a card that will not show. Her day can be one past the server's.
export async function Due() {
  const { tasks } = await loadToday();
  const last = addDays(today(), 8);
  return <DueView tasks={tasks.filter(({ dueDate }) => dueDate <= last)} />;
}

// How many classes and tasks today has, for the greeting.
export async function TodayLine() {
  const { subjects, tasks } = await loadToday();
  return <TodayCounts subjects={subjects} dueDates={tasks.map(({ dueDate }) => dueDate)} />;
}

// This week's classes. Today is picked at first.
export async function Today() {
  const { subjects, hasSubjects } = await loadToday();
  return <TodayView subjects={subjects} hasSubjects={hasSubjects} />;
}

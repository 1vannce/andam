import { and, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { cache } from "react";
import { queryAsUser } from "@/db";
import { spaces, tasks } from "@/db/schema";
import { readSchedule } from "@/lib/study-load";
import { DueView } from "./due-view";
import { TodayView } from "./today-view";

// Everything Due and Today could need. Which day it is, is known only in the browser, so the
// browser picks today's classes and tasks from this. Read once for both places below.
const loadToday = cache(() =>
  queryAsUser(async (tx) => {
    const subjects = await tx.query.spaces.findMany({
      columns: { id: true, name: true, color: true, schedule: true },
      where: and(isNull(spaces.archivedAt), isNotNull(spaces.schedule)),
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
      subjects: subjects.map((subject) => ({
        ...subject,
        schedule: readSchedule(subject.schedule),
      })),
      tasks: dated.map(({ dueDate, ...task }) => ({ ...task, dueDate: dueDate! })),
    };
  }),
);

// The next thing due, and what is late.
export async function Due() {
  return <DueView tasks={(await loadToday()).tasks} />;
}

// Today's classes.
export async function Today() {
  return <TodayView subjects={(await loadToday()).subjects} />;
}

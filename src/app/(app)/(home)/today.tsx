import { and, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { cache } from "react";
import { queryAsUser } from "@/db";
import { spaces, tasks } from "@/db/schema";
import { readSchedule } from "@/lib/study-load";
import { TodayView } from "./today-view";

// Everything Today could need. Which day it is, is known only in the browser, so the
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

// Today's classes and what is due. On a phone it sits above the formats, and on a
// laptop at the top of the other side, so it never pushes the formats down there.
export async function Today({ className }: { className?: string }) {
  const data = await loadToday();
  return <TodayView {...data} className={className} />;
}

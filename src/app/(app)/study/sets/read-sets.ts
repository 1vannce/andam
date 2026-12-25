import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { spaces, studySetItems, studySets } from "@/db/schema";
import { isToPractice, listStudy } from "../list-study";

const isOver = sql`coalesce(${studySets.examDate} < (now() at time zone 'UTC' - interval '12 hours')::date, false)`;

// The user's study sets: the next exam first, then those with no exam day, then those whose
// day is over everywhere, the last one first.
export const listSets = (tx: Tx) =>
  tx
    .select({
      id: studySets.id,
      title: studySets.title,
      examDate: studySets.examDate,
      space: spaces.name,
      color: spaces.color,
      count: sql<number>`(select count(*) from ${studySetItems} where ${studySetItems.setId} = ${studySets.id})`.mapWith(Number),
    })
    .from(studySets)
    .leftJoin(spaces, eq(studySets.spaceId, spaces.id))
    .orderBy(
      sql`${isOver} asc`,
      sql`case when not ${isOver} then ${studySets.examDate} end asc nulls last`,
      sql`${studySets.examDate} desc nulls last`,
      desc(studySets.createdAt),
    );

// One set with what is in it, in the order it is studied: to read, then flashcards, then
// quizzes, each in the order the user put them in. `rest` can still be added.
export async function readSet(tx: Tx, setId: string) {
  const set = await tx.query.studySets.findFirst({
    columns: { id: true, title: true, examDate: true, spaceId: true },
    where: eq(studySets.id, setId),
  });
  if (!set) return undefined;
  const links = await tx
    .select({ itemId: studySetItems.itemId })
    .from(studySetItems)
    .where(and(eq(studySetItems.setId, setId)))
    .orderBy(asc(studySetItems.position), asc(studySetItems.createdAt));
  const all = await listStudy(tx);
  const inSet = links.flatMap(({ itemId }) => all.find(({ id }) => id === itemId) ?? []);
  return {
    set,
    toRead: inSet.filter(({ kind }) => !isToPractice(kind)),
    toPractice: [
      ...inSet.filter(({ kind }) => kind === "flashcards"),
      ...inSet.filter(({ kind }) => kind === "quiz"),
    ],
    rest: all.filter((item) => !inSet.includes(item)),
  };
}

import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { READ_KINDS } from "@/lib/work-limits";
import { formatName } from "../items/work-cards";

// What the Study page shows, by the `templateKind` of saved work. Files are to read too.
const TO_READ: readonly string[] = READ_KINDS;
const TO_PRACTICE: string[] = ["quiz", "flashcards"];

export const isToPractice = (kind: string | null) => TO_PRACTICE.includes(kind ?? "");

const templateKind = sql<string | null>`${items.content}->>'templateKind'`;

// The user's notes, reviewers, files, quizzes and flashcards: subjects by name, then the
// archived ones, then what has no subject. The newest is first in each.
export const listStudy = (tx: Tx) =>
  tx
    .select({
      id: items.id,
      title: items.title,
      isFile: sql<boolean>`${items.kind} = 'file'`,
      driveId: items.driveId,
      kind: templateKind,
      format: formatName,
      // Only what is counted: a note can be long.
      text: sql<string | null>`case when ${inArray(templateKind, TO_PRACTICE)} then ${items.content}->>'text' end`,
      spaceId: spaces.id,
      space: spaces.name,
      color: spaces.color,
      archivedAt: spaces.archivedAt,
    })
    .from(items)
    .leftJoin(spaces, eq(items.spaceId, spaces.id))
    .where(
      or(
        eq(items.kind, "file"),
        and(eq(items.kind, "work"), inArray(templateKind, [...TO_READ, ...TO_PRACTICE])),
      ),
    )
    .orderBy(
      sql`${spaces.id} is null`,
      sql`${spaces.archivedAt} is not null`,
      asc(spaces.name),
      asc(spaces.id),
      desc(items.updatedAt),
      desc(items.id),
    );

export type StudyItem = Awaited<ReturnType<typeof listStudy>>[number];

// One group for each subject, in the order of the rows. No subject is `null`.
export function groupStudy(rows: StudyItem[]) {
  const groups = new Map<string | null, StudyItem[]>();
  for (const row of rows) groups.set(row.spaceId, [...(groups.get(row.spaceId) ?? []), row]);
  return [...groups].map(([spaceId, list]) => ({
    spaceId,
    name: list[0].space,
    color: list[0].color,
    archived: list[0].archivedAt !== null,
    toRead: list.filter(({ kind }) => !isToPractice(kind)),
    toPractice: list.filter(({ kind }) => isToPractice(kind)),
  }));
}

"use server";

import { eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { spaces } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import { typedScheduleSchema } from "@/lib/class-times";
import { detailsChangeSchema } from "@/lib/saved-details";
import { SUBJECT_COLORS, nextColor } from "@/lib/subject-colors";

const name = z
  .string()
  .trim()
  .min(1, "Type a name for the subject.")
  .max(80, "Use a name of 80 characters or fewer.");
const id = z.uuid();
const changed = { id: spaces.id };

// A new subject gets the color the fewest subjects use, so it stands apart.
export async function addSpace(input: { name: string }) {
  return changeAsUser(z.object({ name }), input, async (tx, { name }, ownerId) => {
    const used = await tx.select({ color: spaces.color }).from(spaces).where(isNull(spaces.archivedAt));
    return tx
      .insert(spaces)
      .values({ name, ownerId, color: nextColor(used.map(({ color }) => color)) })
      .returning(changed);
  });
}

// One of the eight subject colors, or none.
export async function setSpaceColor(input: { id: string; color: string | null }) {
  return changeAsUser(
    z.object({ id, color: z.enum(SUBJECT_COLORS).nullable() }),
    input,
    (tx, { id, color }) =>
      tx.update(spaces).set({ color }).where(eq(spaces.id, id)).returning(changed),
  );
}

// Class times typed by hand. An empty list takes them all away.
export async function setSpaceSchedule(input: {
  id: string;
  schedule: { days: string; time: string; room: string }[];
}) {
  return changeAsUser(
    z.object({ id, schedule: typedScheduleSchema }),
    input,
    (tx, { id, schedule }) =>
      tx
        .update(spaces)
        .set({ schedule: schedule.length > 0 ? schedule : null })
        .where(eq(spaces.id, id))
        .returning(changed),
  );
}

export async function renameSpace(input: { id: string; name: string }) {
  return changeAsUser(z.object({ id, name }), input, (tx, { id, name }) =>
    tx.update(spaces).set({ name }).where(eq(spaces.id, id)).returning(changed),
  );
}

// Archiving hides a Space from lists and keeps its tasks. There is no delete.
export async function archiveSpace(input: { id: string; archived: boolean }) {
  return changeAsUser(
    z.object({ id, archived: z.boolean() }),
    input,
    (tx, { id, archived }) =>
      tx
        .update(spaces)
        .set({ archivedAt: archived ? new Date() : null })
        .where(eq(spaces.id, id))
        .returning(changed),
  );
}

// Changes some of a Space's own saved details. An empty value takes one out, so the
// one in Settings is used again.
export async function saveSpaceDetails(input: { id: string; details: Record<string, string> }) {
  return changeAsUser(
    z.object({ id, details: detailsChangeSchema }),
    input,
    (tx, { id, details }) =>
      tx
        .update(spaces)
        .set({
          details: sql`jsonb_strip_nulls(${spaces.details} || ${JSON.stringify(details)}::jsonb)`,
        })
        .where(eq(spaces.id, id))
        .returning(changed),
  );
}

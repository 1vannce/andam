"use server";

import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { items, studySetItems, studySets } from "@/db/schema";
import { changeAsUser, type ChangeResult } from "@/lib/change-as-user";
import { MAX_IN_SET } from "@/lib/work-limits";

export type SetFields = { title: string; spaceId: string | null; examDate: string | null };

const fields = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Type a name for the study set.")
    .max(200, "Use 200 characters or fewer."),
  examDate: z.iso.date("Pick a date from the calendar.").nullable(),
  // The database refuses a Space that belongs to someone else.
  spaceId: z.uuid().nullable(),
});
const setId = z.uuid();
const FULL = "A study set holds 40 things at most. Make another one.";
const MOVED = "The order was changed somewhere else. Here is the saved order.";
const changed = { id: studySets.id };

export async function addSet(input: SetFields): Promise<ChangeResult> {
  const id = randomUUID();
  const result = await changeAsUser(fields, input, (tx, values, ownerId) =>
    tx.insert(studySets).values({ id, ownerId, ...values }).returning(changed),
  );
  if (result.error) return result;
  redirect(`/study/sets/${id}`);
}

export async function editSet(input: SetFields & { setId: string }) {
  return changeAsUser(fields.extend({ setId }), input, (tx, { setId, ...values }) =>
    tx.update(studySets).set(values).where(eq(studySets.id, setId)).returning(changed),
  );
}

// What is in it stays in Study and Saved work.
export async function deleteSet(input: { setId: string }): Promise<ChangeResult> {
  const result = await changeAsUser(z.object({ setId }), input, (tx, { setId }) =>
    tx.delete(studySets).where(eq(studySets.id, setId)).returning(changed),
  );
  if (result.error) return result;
  redirect("/study");
}

// Puts things at the end of the set. One that is in it already, or gone, changes nothing.
export async function addToSet(input: { setId: string; itemIds: string[] }): Promise<ChangeResult> {
  let full = false;
  const result = await changeAsUser(
    z.object({ setId, itemIds: z.array(z.uuid()).min(1).max(MAX_IN_SET, FULL) }),
    input,
    async (tx, { setId, itemIds }, ownerId) => {
      // Locks the set, so two adds at the same moment cannot pass the most it holds.
      const [set] = await tx
        .update(studySets)
        .set({ updatedAt: new Date() })
        .where(eq(studySets.id, setId))
        .returning(changed);
      if (!set) return [];
      const there = await tx
        .select({ itemId: studySetItems.itemId, position: studySetItems.position })
        .from(studySetItems)
        .where(eq(studySetItems.setId, setId));
      const own = await tx.select({ id: items.id }).from(items).where(inArray(items.id, itemIds));
      const fresh = itemIds.filter(
        (id) => own.some((item) => item.id === id) && !there.some(({ itemId }) => itemId === id),
      );
      full = there.length + fresh.length > MAX_IN_SET;
      if (full || fresh.length === 0) return [set];
      const last = Math.max(-1, ...there.map(({ position }) => position));
      await tx
        .insert(studySetItems)
        .values(fresh.map((itemId, i) => ({ ownerId, setId, itemId, position: last + 1 + i })));
      return [set];
    },
  );
  return full ? { error: FULL } : result;
}

// Puts some of the things in a set in this order, in the places they have between them. The
// rest stay where they are, and one that is no longer in the set is passed over.
// `from` is the order the page started from, one list for each group that is shown apart. If
// the saved order of one is different, it was changed somewhere else, and nothing is saved.
export async function orderSet(input: { setId: string; itemIds: string[]; from: string[][] }) {
  let moved = false;
  const ids = z.array(z.uuid()).min(1).max(MAX_IN_SET);
  const result = await changeAsUser(
    z.object({ setId, itemIds: ids, from: z.array(ids).min(1).max(MAX_IN_SET) }),
    input,
    async (tx, { setId, itemIds, from }) => {
      // Locks the set, as in `addToSet`, so nothing is added while the places change.
      const [set] = await tx
        .update(studySets)
        .set({ updatedAt: new Date() })
        .where(eq(studySets.id, setId))
        .returning(changed);
      if (!set) return [];
      const there = await tx
        .select({ itemId: studySetItems.itemId, position: studySetItems.position })
        .from(studySetItems)
        .where(eq(studySetItems.setId, setId))
        .orderBy(asc(studySetItems.position), asc(studySetItems.createdAt));
      // One added or taken out since then does not make it another order.
      moved = from.some((group) => {
        const kept = group.filter((id) => there.some(({ itemId }) => itemId === id));
        const now = there.flatMap(({ itemId }) => (kept.includes(itemId) ? [itemId] : []));
        return now.join() !== kept.join();
      });
      if (moved) return [set];
      const wanted = [...new Set(itemIds)].filter((id) => there.some(({ itemId }) => itemId === id));
      const next = wanted.values();
      const order = there.map(({ itemId }) =>
        wanted.includes(itemId) ? next.next().value! : itemId,
      );
      for (const [position, itemId] of order.entries()) {
        if (there.some((row) => row.itemId === itemId && row.position === position)) continue;
        await tx
          .update(studySetItems)
          .set({ position })
          .where(and(eq(studySetItems.setId, setId), eq(studySetItems.itemId, itemId)));
      }
      return [set];
    },
  );
  return moved ? { error: MOVED } : result;
}

export async function takeFromSet(input: { setId: string; itemId: string }) {
  return changeAsUser(
    z.object({ setId, itemId: z.uuid() }),
    input,
    (tx, { setId, itemId }) =>
      tx
        .delete(studySetItems)
        .where(and(eq(studySetItems.setId, setId), eq(studySetItems.itemId, itemId)))
        .returning({ one: sql`1` }),
  );
}

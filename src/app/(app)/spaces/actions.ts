"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { spaces } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";

const name = z
  .string()
  .trim()
  .min(1, "Type a name for the Space.")
  .max(80, "Use a name of 80 characters or fewer.");
const id = z.uuid();
const changed = { id: spaces.id };

export async function addSpace(input: { name: string }) {
  return changeAsUser(z.object({ name }), input, (tx, { name }, ownerId) =>
    tx.insert(spaces).values({ name, ownerId }).returning(changed),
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

"use server";

import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { items } from "@/db/schema";
import { changeAsUser, type ChangeResult } from "@/lib/change-as-user";
import { MAX_WORK_LENGTH } from "@/lib/work";

// Saved work: finished text, such as an answer from an AI chat.
// Uploaded files are in the same table. Their actions are in ../files/actions.ts.

export type WorkFields = { title: string; text: string; spaceId: string | null };

const fields = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Type a title.")
    .max(200, "Use a title of 200 characters or fewer."),
  text: z
    .string()
    .refine((text) => text.trim(), "Paste the finished work first.")
    .refine(
      (text) => text.length <= MAX_WORK_LENGTH,
      `This is too long. Use ${MAX_WORK_LENGTH.toLocaleString("en-US")} characters or fewer.`,
    ),
  // The database refuses a Space that belongs to someone else.
  spaceId: z.uuid().nullable(),
});
const isWork = (id: string) => and(eq(items.id, id), eq(items.kind, "work"));
const changed = { id: items.id };

export async function saveWork(
  input: WorkFields & { templateKind: string },
): Promise<ChangeResult & { id?: string }> {
  const id = randomUUID();
  const result = await changeAsUser(
    fields.extend({ templateKind: z.string().max(80) }),
    input,
    (tx, { title, spaceId, text, templateKind }, ownerId) =>
      tx
        .insert(items)
        .values({ id, ownerId, spaceId, kind: "work", title, content: { text, templateKind } })
        .returning(changed),
  );
  return result.error ? result : { id };
}

export async function editWork(input: WorkFields & { id: string }) {
  return changeAsUser(
    fields.extend({ id: z.uuid() }),
    input,
    (tx, { id, title, spaceId, text }) =>
      tx
        .update(items)
        // Keeps the other details, such as which template it came from.
        .set({
          title,
          spaceId,
          content: sql`${items.content} || ${JSON.stringify({ text })}::jsonb`,
        })
        .where(isWork(id))
        .returning(changed),
  );
}

// Leads to the list, since the page it was deleted from is gone.
export async function deleteWork(input: { id: string }) {
  const result = await changeAsUser(z.object({ id: z.uuid() }), input, (tx, { id }) =>
    tx.delete(items).where(isWork(id)).returning(changed),
  );
  if (result.error) return result;
  redirect("/items");
}

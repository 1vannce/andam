"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { TASK_STATUSES, tasks } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import type { Task } from "@/lib/tasks";

export type TaskFields = Pick<Task, "title" | "dueDate" | "spaceId"> &
  Partial<Pick<Task, "status">>;

const fields = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Type what the task is.")
    .max(200, "Use 200 characters or fewer."),
  dueDate: z.iso.date("Pick a date from the calendar.").nullable(),
  // The database refuses a Space that belongs to someone else.
  spaceId: z.uuid().nullable(),
  // Left out when it did not change.
  status: z.enum(TASK_STATUSES).optional(),
});
const id = z.uuid();
const changed = { id: tasks.id };

export async function addTask(input: TaskFields) {
  return changeAsUser(fields, input, (tx, values, ownerId) =>
    tx.insert(tasks).values({ ...values, ownerId }).returning(changed),
  );
}

export async function editTask(input: TaskFields & { id: string }) {
  return changeAsUser(fields.extend({ id }), input, (tx, { id, ...values }) =>
    tx.update(tasks).set(values).where(eq(tasks.id, id)).returning(changed),
  );
}

export async function setTaskStatus(input: Pick<Task, "id" | "status">) {
  return changeAsUser(
    z.object({ id, status: z.enum(TASK_STATUSES) }),
    input,
    (tx, { id, status }) =>
      tx.update(tasks).set({ status }).where(eq(tasks.id, id)).returning(changed),
  );
}

export async function deleteTask(input: { id: string }) {
  return changeAsUser(z.object({ id }), input, (tx, { id }) =>
    tx.delete(tasks).where(eq(tasks.id, id)).returning(changed),
  );
}

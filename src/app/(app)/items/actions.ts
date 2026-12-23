"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser } from "@/db";
import { describeError } from "@/db/describe-error";
import { items, profiles, spaces, templates } from "@/db/schema";
import { changeAsUser, type ChangeResult } from "@/lib/change-as-user";
import { extensionOf } from "@/lib/files";
import { daySchema, mergeDetails, readDetails } from "@/lib/saved-details";
import { isTopic } from "@/lib/shelf";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import {
  MAX_CAPTION_LENGTH,
  MAX_NOTES,
  MAX_PHOTOS,
  MAX_WORK_LENGTH,
  NOTE_KIND,
  READ_KINDS,
  PHOTO_EXTENSIONS,
  readWork,
  type WorkPhoto,
} from "@/lib/work";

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
    .refine((text) => text.trim(), "Write or paste the text first.")
    .refine(
      (text) => text.length <= MAX_WORK_LENGTH,
      `This is too long. Use ${MAX_WORK_LENGTH.toLocaleString("en-US")} characters or fewer.`,
    ),
  // The database refuses a Space that belongs to someone else.
  spaceId: z.uuid().nullable(),
});
const isWork = (id: string) => and(eq(items.id, id), eq(items.kind, "work"));
const changed = { id: items.id };

// `savedOn` is the day on the user's device. The saved details of that day are kept
// with the work, so a change in Settings next term does not change older work.
// `templateId` is the format it was made with: its parts are kept with the work.
export async function saveWork(
  input: WorkFields & { templateKind: string; templateId?: string; savedOn: string },
): Promise<ChangeResult & { id?: string }> {
  const id = randomUUID();
  const result = await changeAsUser(
    fields.extend({
      templateKind: z.string().max(80),
      templateId: z.uuid().optional(),
      savedOn: daySchema,
    }),
    input,
    async (tx, { title, spaceId, text, templateKind, templateId, savedOn }, ownerId) => {
      const template = templateId
        ? await tx.query.templates.findFirst({
            columns: { kind: true, name: true, sections: true },
            where: eq(templates.id, templateId),
          })
        : undefined;
      // Only a format of the same kind, so the two never disagree. Its name is kept too,
      // for the label on the work's card.
      const used = template?.kind === templateKind ? template : undefined;
      const parts = used && readSections(used.kind, used.sections);
      const [profile] = await tx
        .select({ details: profiles.details })
        .from(profiles)
        .where(eq(profiles.ownerId, ownerId));
      const [space] = spaceId
        ? await tx.select({ details: spaces.details }).from(spaces).where(eq(spaces.id, spaceId))
        : [];
      const details = mergeDetails(readDetails(profile?.details), readDetails(space?.details));
      return tx
        .insert(items)
        .values({
          id,
          ownerId,
          spaceId,
          kind: "work",
          title,
          content: {
            text,
            templateKind,
            savedOn,
            details,
            ...(used && { parts, formatName: used.name }),
          },
        })
        .returning(changed);
    },
  );
  return result.error ? result : { id };
}

// A note the user wrote in the app. It has no format, so no parts and no saved details.
// Edit and delete it with the actions for saved work.
export async function saveNote(input: WorkFields): Promise<ChangeResult & { id?: string }> {
  const id = randomUUID();
  const result = await changeAsUser(fields, input, (tx, { title, spaceId, text }, ownerId) =>
    tx
      .insert(items)
      .values({
        id,
        ownerId,
        spaceId,
        kind: "work",
        title,
        content: { text, templateKind: NOTE_KIND, parts: [] },
      })
      .returning(changed),
  );
  return result.error ? result : { id };
}

// The text of the user's notes, reviewers too, to put in a prompt. A deleted one is left out, and
// null means they did not load.
export async function readNotes(ids: string[]): Promise<{ id: string; text: string }[] | null> {
  await requireUser();
  const parsed = z.array(z.uuid()).min(1).max(MAX_NOTES).safeParse(ids);
  if (!parsed.success) return null;
  try {
    const rows = await queryAsUser((tx) =>
      tx
        .select({ id: items.id, content: items.content })
        .from(items)
        .where(
          and(
            inArray(items.id, parsed.data),
            eq(items.kind, "work"),
            inArray(sql`${items.content}->>'templateKind'`, [...READ_KINDS]),
          ),
        ),
    );
    return rows.map(({ id, content }) => ({ id, text: readWork(content).text }));
  } catch (error) {
    unstable_rethrow(error);
    console.error("The notes did not load.", describeError(error));
    return null;
  }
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

const photos = z
  .array(
    z.object({
      part: z.string().trim().min(1).max(200),
      fileId: z.uuid(),
      caption: z
        .string()
        .trim()
        .max(MAX_CAPTION_LENGTH, `Use a caption of ${MAX_CAPTION_LENGTH} characters or fewer.`),
    }),
  )
  .max(MAX_PHOTOS, `Use ${MAX_PHOTOS} photos or fewer.`);

const isPhoto = (path: string | null) =>
  PHOTO_EXTENSIONS.some((extension) => extension === extensionOf(path ?? ""));

// Sets the photos placed in a work's parts, as a whole list.
export async function setWorkPhotos(input: { id: string; photos: WorkPhoto[] }) {
  return changeAsUser(
    z.object({ id: z.uuid(), photos }),
    input,
    async (tx, { id, photos }) => {
      // Only the user's own uploads. Row level security hides other users' files, so
      // they are left out, as are files deleted since: the rest of the list still saves.
      const fileIds = [...new Set(photos.map(({ fileId }) => fileId))];
      const files =
        fileIds.length > 0
          ? await tx
              .select({ id: items.id, path: items.filePath })
              .from(items)
              .where(and(inArray(items.id, fileIds), eq(items.kind, "file")))
          : [];
      // A file of the user's own that is not a photo is a mistake: nothing is saved.
      if (!files.every(({ path }) => isPhoto(path))) return [];
      const found = new Set(files.map((file) => file.id));
      const kept = photos.filter(({ fileId }) => found.has(fileId));
      return tx
        .update(items)
        .set({ content: sql`${items.content} || ${JSON.stringify({ photos: kept })}::jsonb` })
        .where(isWork(id))
        .returning(changed);
    },
  );
}

// What the Exam review page knows about a work: its exam topics, and if it is one of the
// user's best. The work itself does not change, so its date stays.
export async function saveShelf(input: { id: string; topics: string[]; portfolio: boolean }) {
  return changeAsUser(
    z.object({
      id: z.uuid(),
      // A topic no pack has any more is left out.
      topics: z
        .array(z.string().max(80))
        .max(300)
        .transform((list) => [...new Set(list)].filter(isTopic)),
      portfolio: z.boolean(),
    }),
    input,
    (tx, { id, topics, portfolio }) =>
      tx
        .update(items)
        .set({
          reviewTopics: topics,
          inPortfolio: portfolio,
          updatedAt: sql`${items.updatedAt}`,
        })
        .where(isWork(id))
        .returning(changed),
  );
}

// Leads to the list, since the page it was deleted from is gone.
export async function deleteWork(input: { id: string }) {
  let list = "/items";
  const result = await changeAsUser(z.object({ id: z.uuid() }), input, async (tx, { id }) => {
    const deleted = await tx
      .delete(items)
      .where(isWork(id))
      .returning({ content: items.content });
    if (deleted.some(({ content }) => readWork(content).templateKind === NOTE_KIND)) {
      list = "/study";
    }
    return deleted;
  });
  if (result.error) return result;
  redirect(list);
}

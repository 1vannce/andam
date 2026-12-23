"use server";

import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser } from "@/db";
import { describeError } from "@/db/describe-error";
import { items } from "@/db/schema";
import { DRIVE_TYPES, MAX_PICKED, driveIdSchema, type DriveFile } from "@/lib/drive-types";
import { changeAsUser, showChange, type ChangeResult } from "@/lib/change-as-user";
import { readUploadSpace, type UploadSpace } from "@/db/upload-limits";
import { EXTENSIONS, MAX_BYTES, type Extension } from "@/lib/files";
import { requireUser } from "@/lib/session";
import {
  getUploadSpace,
  hasArrived,
  lockUpload,
  removeFile,
  removeLeftovers,
  uploadsBucket,
} from "@/lib/uploads";

// An upload takes three steps: `startUpload` gives the browser an address, the browser
// sends the file there, and `finishUpload` saves the row. See ./upload-file.ts.

const FULL = "Your storage is full. Delete a file you no longer need, then try again.";
const NO_ROOM = "This file is bigger than the storage you have left. Delete a file, or use a smaller one.";

// "<user ID>/<random ID>.<ending>". The database and Storage check whose folder it is.
const path = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z]+$/);

export async function startUpload(input: { extension: Extension; size: number }) {
  const user = await requireUser();
  const parsed = z
    .object({ extension: z.enum(EXTENSIONS), size: z.int().min(1).max(MAX_BYTES) })
    .safeParse(input);
  if (!parsed.success) return { error: "This file cannot be added." };

  try {
    await removeLeftovers();
  } catch (error) {
    unstable_rethrow(error);
    // The next upload tries again.
    console.error("Leftover files were not removed.", describeError(error));
  }

  // The bucket's own rule refuses someone who is at their limit, but it cannot know the size
  // of a file that has not arrived. So the size is checked here, and again after it arrived.
  try {
    const { used, limit } = await getUploadSpace();
    if (used >= limit) return { error: FULL };
    if (used + parsed.data.size > limit) return { error: NO_ROOM };
  } catch (error) {
    unstable_rethrow(error);
    console.error("The storage in use was not read.", describeError(error));
    return { error: "The upload did not start. Please try again." };
  }

  const { data, error } = await (
    await uploadsBucket()
  ).createSignedUploadUrl(`${user.id}/${randomUUID()}.${parsed.data.extension}`);
  if (error) {
    console.error("Storage did not start an upload.");
    return { error: "The upload did not start. Please try again." };
  }
  return { url: data.signedUrl, path: data.path };
}

// Gives the new row's ID, so a photo can be placed in saved work right away, and the space
// used now, for a warning when it is almost full.
export async function finishUpload(input: {
  path: string;
  title: string;
  spaceId: string;
}): Promise<ChangeResult & { id?: string; space?: UploadSpace }> {
  const id = randomUUID();
  let space: UploadSpace | undefined;
  const result = await changeAsUser(
    z.object({ path, title: z.string().trim().min(1).max(200), spaceId: z.uuid() }),
    input,
    async (tx, { path, title, spaceId }, ownerId) => {
      await lockUpload(tx, path);
      if (!(await hasArrived(tx, path))) return [];
      // The file counts by now. The caller deletes it when no row was saved.
      space = await readUploadSpace(tx);
      if (space.used > space.limit) return [];
      return tx
        .insert(items)
        .values({ id, ownerId, spaceId, title, kind: "file", filePath: path })
        .returning({ id: items.id });
    },
  );
  if (!result.error) return { id, space };
  return space && space.used > space.limit ? { error: NO_ROOM, space } : result;
}

// After a failed upload: deletes the file, unless its row was saved and only the
// answer was lost on the way. Then `saved` is true.
export async function dropUpload(input: { path: string }): Promise<{ saved: boolean }> {
  await requireUser();
  const parsed = z.object({ path }).safeParse(input);
  if (!parsed.success) return { saved: false };

  const saved = await queryAsUser(async (tx) => {
    await lockUpload(tx, parsed.data.path);
    const rows = await tx
      .select({ id: items.id })
      .from(items)
      .where(eq(items.filePath, parsed.data.path));
    if (rows.length > 0) return true;
    await removeFile(tx, parsed.data.path);
    return false;
  });
  if (saved) showChange();
  return { saved };
}

// Saves links to files the user picked in Google's own picker. Nothing is copied. Picking
// a file again only takes over its new name.
export async function addDriveFiles(input: { spaceId: string; files: DriveFile[] }) {
  return changeAsUser(
    z.object({
      spaceId: z.uuid(),
      files: z
        .array(
          z.object({
            id: driveIdSchema,
            name: z.string().trim().min(1).transform((name) => name.normalize("NFC").slice(0, 200)),
            type: z.enum(DRIVE_TYPES, "This file cannot be added."),
          }),
        )
        .min(1)
        .max(MAX_PICKED),
    }),
    input,
    (tx, { spaceId, files }, ownerId) =>
      tx
        .insert(items)
        .values(
          // Two rows with one ID in the same statement would fail.
          [...new Map(files.map((file) => [file.id, file])).values()].map(({ id, name, type }) => ({
            ownerId,
            spaceId,
            title: name,
            kind: "file" as const,
            driveId: id,
            content: { driveType: type },
          })),
        )
        .onConflictDoUpdate({
          target: [items.spaceId, items.driveId],
          set: { title: sql`excluded.title`, content: sql`excluded.content`, updatedAt: new Date() },
        })
        .returning({ id: items.id }),
  );
}

// The row goes only if the file goes too.
export async function deleteFile(input: { id: string }) {
  return changeAsUser(z.object({ id: z.uuid() }), input, async (tx, { id }) => {
    const gone = await tx
      .delete(items)
      .where(and(eq(items.id, id), eq(items.kind, "file")))
      .returning({ path: items.filePath });
    // A Drive link has no file here. The one in the user's Drive is never touched.
    for (const { path } of gone) if (path) await removeFile(tx, path);
    return gone;
  });
}

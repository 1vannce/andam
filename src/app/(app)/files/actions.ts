"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { queryAsUser } from "@/db";
import { describeError } from "@/db/describe-error";
import { items } from "@/db/schema";
import { changeAsUser, type ChangeResult } from "@/lib/change-as-user";
import { EXTENSIONS, MAX_BYTES, type Extension } from "@/lib/files";
import { requireUser } from "@/lib/session";
import {
  hasArrived,
  lockUpload,
  removeFile,
  removeLeftovers,
  uploadsBucket,
} from "@/lib/uploads";

// An upload takes three steps: `startUpload` gives the browser an address, the browser
// sends the file there, and `finishUpload` saves the row. See ./upload-file.ts.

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

  const { data, error } = await (
    await uploadsBucket()
  ).createSignedUploadUrl(`${user.id}/${randomUUID()}.${parsed.data.extension}`);
  if (error) {
    console.error("Storage did not start an upload.");
    return { error: "The upload did not start. Please try again." };
  }
  return { url: data.signedUrl, path: data.path };
}

// Gives the new row's ID, so a photo can be placed in saved work right away.
export async function finishUpload(input: {
  path: string;
  title: string;
  spaceId: string;
}): Promise<ChangeResult & { id?: string }> {
  const id = randomUUID();
  const result = await changeAsUser(
    z.object({ path, title: z.string().trim().min(1).max(200), spaceId: z.uuid() }),
    input,
    async (tx, { path, title, spaceId }, ownerId) => {
      await lockUpload(tx, path);
      if (!(await hasArrived(tx, path))) return [];
      return tx
        .insert(items)
        .values({ id, ownerId, spaceId, title, kind: "file", filePath: path })
        .returning({ id: items.id });
    },
  );
  return result.error ? result : { id };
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
  if (saved) refresh();
  return { saved };
}

// The row goes only if the file goes too.
export async function deleteFile(input: { id: string }) {
  return changeAsUser(z.object({ id: z.uuid() }), input, async (tx, { id }) => {
    const gone = await tx
      .delete(items)
      .where(and(eq(items.id, id), eq(items.kind, "file")))
      .returning({ path: items.filePath });
    for (const { path } of gone) await removeFile(tx, path!);
    return gone;
  });
}

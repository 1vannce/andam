import "server-only";
import { and, eq, gt, lt, notExists, sql } from "drizzle-orm";
import { pgSchema, text, timestamp } from "drizzle-orm/pg-core";
import { queryAsUser } from "@/db";
import type { Tx } from "@/db/as-user";
import { items } from "@/db/schema";
import { BUCKET } from "./files";
import { createSessionClient } from "./session";

// Uploaded files. The browser sends each one straight to Storage, so a file arrives
// before its row in `items`. The rules here keep the two together.

// Supabase's own table of stored files. Only read here: Storage itself changes it.
// Its row level security shows a user their own folder only.
const storedFiles = pgSchema("storage").table("objects", {
  bucketId: text("bucket_id"),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }),
});

// Storage as the signed-in user, so the bucket's rules apply.
export const uploadsBucket = async () =>
  (await createSessionClient()).storage.from(BUCKET);

// Saving a row and giving up on an upload must not run at the same time for one file.
export const lockUpload = (tx: Tx, path: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${path}))`);

// Only a file that just arrived may get a row, since `removeLeftovers` may be
// deleting an older one.
export async function hasArrived(tx: Tx, path: string): Promise<boolean> {
  const found = await tx
    .select({ name: storedFiles.name })
    .from(storedFiles)
    .where(
      and(
        eq(storedFiles.bucketId, BUCKET),
        eq(storedFiles.name, path),
        gt(storedFiles.createdAt, sql`now() - interval '30 minutes'`),
      ),
    );
  return found.length > 0;
}

// Throws when the file is still there, so the caller's transaction is undone too.
export async function removeFile(tx: Tx, path: string): Promise<void> {
  const { error } = await (await uploadsBucket()).remove([path]);
  if (error) throw new Error("Storage did not delete a file.");
  const left = await tx
    .select({ name: storedFiles.name })
    .from(storedFiles)
    .where(and(eq(storedFiles.bucketId, BUCKET), eq(storedFiles.name, path)));
  if (left.length > 0) throw new Error("Storage kept a file it was told to delete.");
}

// Deletes files that never got a row, such as when the phone lost its connection
// right after sending one.
export async function removeLeftovers(): Promise<void> {
  const leftovers = await queryAsUser((tx) =>
    tx
      .select({ name: storedFiles.name })
      .from(storedFiles)
      .where(
        and(
          eq(storedFiles.bucketId, BUCKET),
          lt(storedFiles.createdAt, sql`now() - interval '1 hour'`),
          notExists(
            tx.select({ id: items.id }).from(items).where(eq(items.filePath, storedFiles.name)),
          ),
        ),
      )
      .limit(100),
  );
  if (leftovers.length === 0) return;
  const { error } = await (await uploadsBucket()).remove(leftovers.map(({ name }) => name));
  if (error) throw new Error("Storage did not delete leftover files.");
}

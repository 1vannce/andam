import { eq, sql } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";
import { normalizeEmail } from "../lib/allowlist";
import type { Db, Tx } from "./as-user";
import { uploadLimits } from "./schema";

const MB = 1024 * 1024;

export type UploadSpace = { used: number; limit: number };

// The space of the user this transaction runs as. See drizzle/0015_upload_limits.sql.
export async function readUploadSpace(tx: Tx): Promise<UploadSpace> {
  const [space] = await tx
    .select({
      used: sql`public.uploads_used()`.mapWith(Number),
      limit: sql`public.upload_limit()`.mapWith(Number),
    })
    .from(sql`(select 1) as one`);
  return space;
}

// For `npm run limit`. No number goes back to the usual limit. False when nobody with that
// email has signed in yet.
export function setUploadLimit(db: Db, email: string, megabytes?: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: authUsers.id })
      .from(authUsers)
      .where(eq(sql`lower(${authUsers.email})`, normalizeEmail(email)));
    if (!user) return false;
    if (megabytes === undefined) {
      await tx.delete(uploadLimits).where(eq(uploadLimits.ownerId, user.id));
      return true;
    }
    const maxBytes = megabytes * MB;
    await tx
      .insert(uploadLimits)
      .values({ ownerId: user.id, maxBytes })
      .onConflictDoUpdate({
        target: uploadLimits.ownerId,
        set: { maxBytes, updatedAt: new Date() },
      });
    return true;
  });
}

// How many people have each limit of their own. Never who.
export const countUploadLimits = (db: Db) =>
  db
    .select({
      megabytes: sql`${uploadLimits.maxBytes} / ${sql.raw(String(MB))}`.mapWith(Number),
      people: sql`count(*)`.mapWith(Number),
    })
    .from(uploadLimits)
    .groupBy(uploadLimits.maxBytes)
    .orderBy(uploadLimits.maxBytes);

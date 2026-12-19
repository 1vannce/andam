import { and, eq, gte } from "drizzle-orm";
import type { Db } from "./as-user";
import { aiRequests } from "./schema";

// Gives back a turn of the daily AI limit when the AI gave no answer, such as when it
// was busy. Users cannot delete these rows themselves, or they could undo the limit,
// so this runs as the database owner. It removes only that user's row, and only a
// fresh one, made in the last few minutes for the try that just failed.
export async function releaseTurn(db: Db, ownerId: string, turnId: string): Promise<void> {
  const fresh = new Date(Date.now() - 5 * 60 * 1000);
  await db
    .delete(aiRequests)
    .where(
      and(
        eq(aiRequests.id, turnId),
        eq(aiRequests.ownerId, ownerId),
        gte(aiRequests.createdAt, fresh),
      ),
    );
}

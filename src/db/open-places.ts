import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db, Tx } from "./as-user";
import { openPlaces } from "./schema";

// Open sign-up, off until OPEN_PLACES is set. Anyone with a Google account gets a place while
// one is free, and waits in line when none is.

// How many places there are in all. Anything but a whole number above 0 means off.
export function openPlacesFrom(value: string | undefined): number {
  return /^\d{1,6}$/.test(value?.trim() ?? "") ? Number(value) : 0;
}

// Who has a place now. A person the owner blocked has none.
export const hasPlace = and(isNotNull(openPlaces.letInAt), eq(openPlaces.blocked, false));
const isWaiting = and(isNull(openPlaces.letInAt), eq(openPlaces.blocked, false));

// For someone who got in another way, so they do not take a place someone else waits for.
export const leaveLine = (tx: Tx, ownerId: string) =>
  tx.delete(openPlaces).where(and(eq(openPlaces.ownerId, ownerId), isWaiting));

// Puts the user in line, then gives the free places to whoever has waited longest. True when
// the user has a place. Raising the number lets the next people in, and lowering it takes
// nobody's place away.
export async function takeOpenPlace(db: Db, userId: string, places: number): Promise<boolean> {
  if (places <= 0) return false;
  return db.transaction(async (tx) => {
    // One at a time, so two people cannot both take the last place.
    await tx.execute(sql`select set_config('lock_timeout', '5s', true)`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('open_places', 0))`);
    // The time of this statement: the transaction may have started before it got the lock.
    await tx
      .insert(openPlaces)
      .values({ ownerId: userId, createdAt: sql`clock_timestamp()` })
      .onConflictDoNothing();
    const free = places - (await tx.$count(openPlaces, hasPlace));
    if (free > 0) {
      const next = tx
        .select({ ownerId: openPlaces.ownerId })
        .from(openPlaces)
        .where(isWaiting)
        .orderBy(asc(openPlaces.createdAt), asc(openPlaces.ownerId))
        .limit(free);
      await tx
        .update(openPlaces)
        .set({ letInAt: sql`now()` })
        .where(inArray(openPlaces.ownerId, next));
    }
    return (await tx.$count(openPlaces, and(eq(openPlaces.ownerId, userId), hasPlace))) > 0;
  });
}

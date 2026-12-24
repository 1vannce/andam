import { and, count, eq, exists, gte, or, sql } from "drizzle-orm";
import type { Db, Tx } from "./as-user";
import { AI_ACTIONS, aiPastRequests, aiRequests, profiles, type AiAction } from "./schema";

// The daily AI limit, shared by everyone who uses the app. Users see only their own rows,
// so counting everyone's runs as the database owner. App code reaches this through
// src/db/index.ts, which takes the user from the session.

export type AiRules = {
  // The most answers one person may get a day.
  limit: number;
  // The most answers the whole app may give a day.
  total: number;
  // The moment today began.
  since: Date;
};

// What one person has left today. `limit` is their fair share, which gets smaller as more
// people use AI help. `sharedUsedUp` is true when the whole app has no answers left.
export type AiShare = { left: number; limit: number; sharedUsedUp: boolean };

// Everyone gets at least this many, while the app's total lasts.
const MIN_SHARE = 3;
const DAY = 24 * 60 * 60 * 1000;

type Use = { own: number; everyone: number; people: number };

export function shareOut(
  { own, everyone, people }: Use,
  { limit, total }: Pick<AiRules, "limit" | "total">,
): AiShare {
  const share = Math.min(limit, Math.max(MIN_SHARE, Math.floor(total / people)));
  const sharedLeft = Math.max(total - everyone, 0);
  return {
    left: Math.max(Math.min(share - own, sharedLeft), 0),
    limit: share,
    sharedUsedUp: sharedLeft === 0,
  };
}

// Numbers only, never whose rows they are.
async function countUse(tx: Tx, ownerId: string, { limit, since }: AiRules): Promise<Use> {
  // Today and the 6 days before it.
  const weekStart = new Date(since.getTime() - 6 * DAY);
  // Before drizzle/0014_ai_requests_read_only.sql, anyone with a Google account could add
  // rows, even one the app refused. Only people the app let in have a profile, so rows of
  // others still do not count.
  const isLetIn = exists(
    tx.select({ ownerId: profiles.ownerId }).from(profiles).where(eq(profiles.ownerId, aiRequests.ownerId)),
  );
  const person = tx
    .select({
      ownerId: aiRequests.ownerId,
      used: sql<number>`count(*) filter (where ${gte(aiRequests.createdAt, since)})`.as("used"),
    })
    .from(aiRequests)
    .where(
      and(gte(aiRequests.createdAt, weekStart), or(eq(aiRequests.ownerId, ownerId), isLetIn)),
    )
    .groupBy(aiRequests.ownerId)
    .as("person");
  const isAsking = eq(person.ownerId, ownerId);
  const [use] = await tx
    .select({
      own: sql`coalesce(sum(${person.used}) filter (where ${isAsking}), 0)`.mapWith(Number),
      // Counting only up to the limit of each person keeps rows added before 0014, or a
      // lower limit set during the day, from using up everyone's.
      everyone: sql`coalesce(sum(least(${person.used}, ${limit})), 0)`.mapWith(Number),
      others: sql`count(*) filter (where not ${isAsking})`.mapWith(Number),
    })
    .from(person);
  // Answers of accounts deleted today. See ./delete-account.ts.
  const past = await tx.$count(aiPastRequests, gte(aiPastRequests.createdAt, since));
  // The person asking counts too, even on their first try.
  return { own: use.own, everyone: use.everyone + past, people: use.others + 1 };
}

// In a transaction, like every query of the app. See `hasSeat` in ./invites.ts.
export const readShare = (db: Db, ownerId: string, rules: AiRules): Promise<AiShare> =>
  db.transaction(async (tx) => shareOut(await countUse(tx, ownerId, rules), rules));

export type TakenTurn =
  | { status: "ok"; id: string; share: AiShare }
  // Their own share is used up, or the whole app's total is.
  | { status: "used-up" | "shared-used-up"; share: AiShare };

// Takes one of today's turns before the AI is asked. One lock for the whole app makes tries
// at the same moment wait for each other, so they cannot all read the same count and pass
// the total together. Keep this short: no AI call and no second connection in here.
export function takeTurn(
  db: Db,
  ownerId: string,
  action: AiAction,
  rules: AiRules,
): Promise<TakenTurn> {
  return db.transaction(async (tx) => {
    // If one try gets stuck, the others stop waiting instead of using up every connection.
    await tx.execute(sql`select set_config('lock_timeout', '5s', true)`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('ai_requests', 0))`);
    const use = await countUse(tx, ownerId, rules);
    const share = shareOut(use, rules);
    if (share.sharedUsedUp) return { status: "shared-used-up", share };
    if (share.left === 0) return { status: "used-up", share };
    const [{ id }] = await tx
      .insert(aiRequests)
      .values({ ownerId, action })
      .returning({ id: aiRequests.id });
    const after = { ...use, own: use.own + 1, everyone: use.everyone + 1 };
    return { status: "ok", id, share: shareOut(after, rules) };
  });
}

// Gives back a turn of the daily AI limit when the AI gave no answer, such as when it
// was busy. Users cannot add or delete these rows themselves, or they could undo the limit,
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

// How many answers the built-in AI gave for each action, in the last 7 days and since the
// start, most used first. Counts only, never whose. `action` is null for answers from before
// it was kept.
export async function countAiUse(db: Db) {
  const weekAgo = new Date(Date.now() - 7 * DAY);
  const read = (table: typeof aiRequests | typeof aiPastRequests) =>
    db
      .select({
        action: table.action,
        week: sql`count(*) filter (where ${gte(table.createdAt, weekAgo)})`.mapWith(Number),
        all: count(),
      })
      .from(table)
      .groupBy(table.action);
  const rows = [...(await read(aiRequests)), ...(await read(aiPastRequests))];
  return [...AI_ACTIONS, null]
    .map((action) => {
      const same = rows.filter((row) => row.action === action);
      return {
        action,
        week: same.reduce((sum, row) => sum + row.week, 0),
        all: same.reduce((sum, row) => sum + row.all, 0),
      };
    })
    .filter(({ action, all }) => action !== null || all > 0)
    .sort((a, b) => b.all - a.all);
}

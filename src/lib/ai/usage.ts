import "server-only";
import { and, count, eq, gte, sql } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { aiRequests } from "@/db/schema";

// The moment today began in `timeZone`, such as midnight in Manila.
export function startOfDay(timeZone: string, now = new Date()): Date {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const offset = wall - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day) - offset);
}

// AI answers this user got today. Row level security keeps it to their own rows.
export async function usedToday(tx: Tx, ownerId: string, since: Date): Promise<number> {
  const [row] = await tx
    .select({ used: count() })
    .from(aiRequests)
    .where(and(eq(aiRequests.ownerId, ownerId), gte(aiRequests.createdAt, since)));
  return row?.used ?? 0;
}

// Takes one of today's turns before the AI is asked, or returns null when none is
// left. A lock on the user makes tries at the same moment wait for each other, so
// they cannot all read the same count and pass the limit together.
export async function reserveTurn(
  tx: Tx,
  ownerId: string,
  since: Date,
  limit: number,
): Promise<{ id: string; used: number } | null> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ownerId}, 0))`);
  const used = await usedToday(tx, ownerId, since);
  if (used >= limit) return null;
  // Written out, since the grant covers owner_id alone, and Drizzle would name
  // every column, the ones left to their defaults too.
  const result = (await tx.execute(
    sql`insert into ${aiRequests} (owner_id) values (${ownerId}) returning id`,
  )) as unknown as { id: string }[] | { rows: { id: string }[] };
  // postgres.js gives the rows as an array, and PGlite, in tests, in `rows`.
  const [turn] = Array.isArray(result) ? result : result.rows;
  return { id: turn.id, used: used + 1 };
}

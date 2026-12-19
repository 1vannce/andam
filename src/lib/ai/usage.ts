import "server-only";
import { and, count, eq, gte } from "drizzle-orm";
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

// Counts one answer. Only answers that came back count, never a busy or failed try.
export async function recordUse(tx: Tx, ownerId: string): Promise<void> {
  await tx.insert(aiRequests).values({ ownerId });
}

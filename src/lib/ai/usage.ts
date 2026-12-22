import "server-only";
import type { AiRules } from "@/db/ai-turns";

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

// The limits of AI help for today, as src/db/ai-turns.ts takes them.
export const todaysRules = ({
  limit,
  total,
  timeZone,
}: {
  limit: number;
  total: number;
  timeZone: string;
}): AiRules => ({ limit, total, since: startOfDay(timeZone) });

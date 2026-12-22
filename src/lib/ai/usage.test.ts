import { expect, test } from "vitest";
import { startOfDay, todaysRules } from "./usage";

test("a day starts at midnight in the time zone", () => {
  // 7:30 AM on December 20 in Manila, which is 8 hours ahead of UTC.
  const now = new Date("2026-12-19T23:30:00Z");
  expect(startOfDay("Asia/Manila", now).toISOString()).toBe("2026-12-19T16:00:00.000Z");
  expect(startOfDay("UTC", now).toISOString()).toBe("2026-12-19T00:00:00.000Z");
});

test("today's rules use the day of the time zone, for the person and the total", () => {
  expect(todaysRules({ limit: 20, total: 100, timeZone: "Asia/Manila" })).toEqual({
    limit: 20,
    total: 100,
    since: startOfDay("Asia/Manila"),
  });
});

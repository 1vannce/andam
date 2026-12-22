// A calendar day, such as "2026-12-18", with no time or time zone.

// Today, as the user's device sees it. Not `toISOString`, which is UTC.
export const today = (now = new Date()) =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

// "December 18, 2026". Read as a calendar day, so no time zone can move it.
export function formatDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

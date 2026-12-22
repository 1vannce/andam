import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { TodayView } from "./today-view";

// Monday at 10:00.
vi.mock("@/lib/use-now", () => ({
  useNow: () => ({ date: "2026-01-05", day: 1, minutes: 600 }),
}));

const subject = (name: string, time: string, color: "red" | "teal" | null) => ({
  id: name,
  name,
  color,
  schedule: [{ days: "M", time, room: "Room 1" }],
});

test("each class today is a card in its subject's color that says if it is on or over", () => {
  const html = renderToStaticMarkup(
    <TodayView
      subjects={[
        subject("Later", "1:00-2:30 PM", null),
        subject("Over", "8:30-10:00 AM", "red"),
        subject("On", "10:00-11:00 AM", "teal"),
      ]}
    />,
  );
  const cards = html.match(/<li .*?<\/li>/g)!;
  expect(cards).toHaveLength(3);
  const [over, on, later] = cards;

  expect(over).toContain("bg-paper-red");
  expect(over).toContain("data-over");
  expect(over).toContain("Ended");
  expect(over).not.toContain("Now");

  expect(on).toContain("bg-paper-teal");
  expect(on).not.toContain("data-over");
  expect(on).toContain("Now");
  expect(on).not.toContain("Ended");

  // Not started, and its subject has no color.
  expect(later).toContain("bg-paper-gray");
  expect(later).not.toContain("data-over");
  expect(later).not.toMatch(/Now|Ended/);
});

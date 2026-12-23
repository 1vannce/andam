import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { TodayCounts } from "./today-date";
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

// The seven buttons of the week strip.
const days = (html: string) => html.match(/<button .*?<\/button>/g)!;
const label = (day: string) => day.match(/aria-label="([^"]*)"/)![1];
const dots = (day: string) => day.match(/class-dot/g)?.length ?? 0;

test("the strip runs Monday to Sunday, with today marked and picked and a dot per class", () => {
  const html = renderToStaticMarkup(
    <TodayView
      subjects={[
        { ...subject("One", "", "red"), schedule: [{ days: "MWF", time: "7:30-9:00 AM", room: "" }] },
        {
          ...subject("Two", "", null),
          schedule: [
            { days: "W", time: "9:00-10:00 AM", room: "" },
            { days: "W", time: "1:00-2:30 PM", room: "" },
          ],
        },
      ]}
    />,
  );
  const strip = days(html);
  expect(strip.map(label)).toEqual([
    "Mon, Jan 5, 1 class",
    "Tue, Jan 6, no classes",
    "Wed, Jan 7, 3 classes",
    "Thu, Jan 8, no classes",
    "Fri, Jan 9, 1 class",
    "Sat, Jan 10, no classes",
    "Sun, Jan 11, no classes",
  ]);
  expect(strip.map(dots)).toEqual([1, 0, 3, 0, 1, 0, 0]);
  expect(strip.map((day) => day.includes('aria-pressed="true"')).indexOf(true)).toBe(0);
  expect(strip.map((day) => day.includes('aria-current="date"')).indexOf(true)).toBe(0);
});

test("a day's label does not say there are no classes when that is not known", () => {
  // The second class cannot be read, so it may be on any day.
  const schedule = [
    { days: "M", time: "7:30-9:00 AM", room: "" },
    { days: "TBA", time: "1:00-2:30 PM", room: "" },
  ];
  const html = renderToStaticMarkup(
    <TodayView subjects={[{ ...subject("One", "", "red"), schedule }]} />,
  );
  expect(days(html).map(label).slice(0, 2)).toEqual(["Mon, Jan 5, 1 class", "Tue, Jan 6"]);
  // The note that lists the class with no day.
  expect(html).toContain("Some class times cannot be read");

  // No class times at all.
  const empty = renderToStaticMarkup(
    <TodayView subjects={[{ ...subject("One", "", "red"), schedule: [] }]} />,
  );
  expect(days(empty).map(label).slice(0, 2)).toEqual(["Mon, Jan 5", "Tue, Jan 6"]);
});

const counts = (classes: number, ...dueDates: string[]) =>
  renderToStaticMarkup(
    <TodayCounts
      subjects={Array.from({ length: classes }, (_, i) => subject(`${i}`, "1:00-2:30 PM", null))}
      dueDates={dueDates}
    />,
  );

test("the greeting counts today's classes and what is due today", () => {
  const [today, tomorrow] = ["2026-01-05", "2026-01-06"];
  expect(counts(2, today, tomorrow)).toContain("2 classes today, 1 task due.");
  expect(counts(1, today, today)).toContain("1 class today, 2 tasks due.");
  expect(counts(1)).toContain("1 class today, no tasks due.");
  // Late ones are counted too.
  expect(counts(2, today, "2026-01-02")).toContain("2 classes today, 1 task due, 1 late.");
  expect(counts(1, "2026-01-01", "2026-01-02")).toContain("1 class today, no tasks due, 2 late.");
  expect(counts(2, today)).toContain("2 ka klase karon, 1 ka deadline.");
  expect(counts(2, today)).toContain("2 klase ngayon, 1 deadline.");
});

test("with no class times, the greeting does not say there are no classes", () => {
  expect(counts(0, "2026-01-05")).toContain("1 task due today.");
  expect(counts(0, "2026-01-05", "2026-01-02")).toContain("1 task due today, 1 late.");
  expect(counts(0, "2026-01-02")).toContain("1 late task.");
  expect(counts(0)).toContain("Andam na ka?");
  // A class on another day is a known time, so today has none.
  const tuesday = { ...subject("Two", "", null), schedule: [{ days: "T", time: "1:00-2:30 PM", room: "" }] };
  expect(renderToStaticMarkup(<TodayCounts subjects={[tuesday]} dueDates={[]} />)).toContain(
    "No classes today, no tasks due.",
  );
  // One that cannot be read may be today, so it is not said that there are none.
  const unread = { ...subject("Three", "", null), schedule: [{ days: "M", time: "TBA", room: "" }] };
  const both = renderToStaticMarkup(<TodayCounts subjects={[tuesday, unread]} dueDates={[]} />);
  expect(both).toContain("Andam na ka?");
});

test("with no class times, the way to add them shows only once there are subjects", () => {
  const bare = (name: string) => ({ ...subject(name, "", null), id: name, schedule: [] });
  // Each opens the form for that subject's class times.
  const one = renderToStaticMarkup(<TodayView subjects={[bare("One")]} />);
  expect(one).toMatch(/href="\/spaces\/One#times"[^>]*><span[^>]*>Add class times</);
  const two = renderToStaticMarkup(<TodayView subjects={[bare("One"), bare("Two")]} />);
  expect(two).toContain("No class times yet. Add them to:");
  expect(two).toContain('href="/spaces/Two#times"');
  const none = renderToStaticMarkup(<TodayView subjects={[]} />);
  expect(none).toContain("No class times yet.");
  expect(none).not.toContain("Add class times");
  expect(none).not.toContain("#times");
});

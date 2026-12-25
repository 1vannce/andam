import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { useNow } from "@/lib/use-now";
import { ExamDay } from "./exam-day";

vi.mock("@/lib/use-now");

const on = (date?: string) =>
  vi.mocked(useNow).mockReturnValue(date ? { date, day: 1, minutes: 480 } : undefined);
const draw = (date: string) => renderToStaticMarkup(<ExamDay date={date} />);

beforeEach(() => on("2026-12-30"));

test("it says how many days are left, also into the next year", () => {
  expect(draw("2027-01-08")).toContain(">Exam: Fri, Jan 8, 2027 · 9 days left<");
  expect(draw("2027-01-08")).toContain("9 ka adlaw na lang");
  expect(draw("2027-01-08")).toContain("9 araw na lang");
  expect(draw("2027-01-01")).toContain("2 days left");
});

test("today, tomorrow and an exam that is over have their own words", () => {
  expect(draw("2026-12-30")).toContain(">Exam: Wed, Dec 30 · today<");
  expect(draw("2026-12-31")).toContain(">Exam: Thu, Dec 31 · tomorrow<");
  expect(draw("2026-12-29")).toContain(">Exam: Tue, Dec 29 · ended<");
  expect(draw("2025-12-30")).toContain("2025 · ended<");
});

test("it counts whole days when the clocks change", () => {
  on("2026-03-07");
  expect(draw("2026-03-09")).toContain("2 days left");
});

test("before the device's day is known, only the date shows", () => {
  on(undefined);
  expect(draw("2027-01-08")).toContain(">Exam: Fri, Jan 8<");
});

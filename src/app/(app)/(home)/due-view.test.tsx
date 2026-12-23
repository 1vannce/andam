import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { DueView } from "./due-view";

vi.mock("@/lib/use-now", () => ({ useNow: () => ({ date: "2026-01-05", day: 1, minutes: 480 }) }));

const task = (title: string, dueDate: string) => ({ id: title, title, dueDate, subject: null });
const draw = (...tasks: ReturnType<typeof task>[]) =>
  renderToStaticMarkup(<DueView tasks={tasks} />);

test("the late task that waited the longest is named", () => {
  expect(draw(task("Essay", "2026-01-02"))).toContain(">Late: Essay<");
  const html = draw(task("Essay", "2026-01-02"), task("Lab report", "2026-01-01"), task("Quiz", "2026-01-05"));
  expect(html).toContain("Late: Lab report and 1 more");
  expect(html).toContain("Due today");
  expect(draw(task("Quiz", "2026-01-05"))).not.toContain("Late:");
});

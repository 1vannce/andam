import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { TaskList } from "./task-list";

vi.mock("./actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

test("an empty subject page does not say there are no tasks at all", () => {
  expect(renderToStaticMarkup(<TaskList tasks={[]} spaces={[]} />)).toContain("Wala kay buluhaton karon");

  const subject = renderToStaticMarkup(<TaskList tasks={[]} spaces={[]} spaceId="biology" />);
  expect(subject).toContain("No tasks in this subject");
  expect(subject).not.toContain("Wala kay buluhaton karon");
});

test("a done task has its tick box ticked and its title crossed out", () => {
  const task = { id: "1", title: "Lab report", spaceId: null, dueDate: null };
  const done = renderToStaticMarkup(
    <TaskList tasks={[{ ...task, status: "done" }]} spaces={[]} />,
  );
  expect(done).toMatch(/<input type="checkbox"[^>]*checked=""/);
  expect(done).toMatch(/line-through[^>]*>Lab report</);

  const open = renderToStaticMarkup(<TaskList tasks={[{ ...task, status: "todo" }]} spaces={[]} />);
  expect(open).not.toMatch(/checked=""/);
  expect(open).not.toContain("line-through");
  // The status is picked in the edit form. The row only says it when it is started.
  expect(open).not.toContain("<select");
  expect(open).not.toContain("Doing");
  expect(
    renderToStaticMarkup(<TaskList tasks={[{ ...task, status: "doing" }]} spaces={[]} />),
  ).toContain("Doing");
});

test("a task has a dot in the color of its subject, and gray for one with no color", () => {
  const task = { id: "1", title: "Lab report", spaceId: "biology", dueDate: null, status: "todo" } as const;
  const space = { id: "biology", name: "Biology", archived: false };
  const list = (color: "teal" | null) =>
    renderToStaticMarkup(<TaskList tasks={[task]} spaces={[{ ...space, color }]} />);
  expect(list("teal")).toContain("bg-subject-teal");
  expect(list(null)).not.toContain("bg-subject-");
  expect(list(null)).toContain("bg-muted-foreground");
});

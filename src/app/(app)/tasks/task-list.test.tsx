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
});

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { TaskList } from "./task-list";

vi.mock("./actions", () => ({}));

test("an empty subject page does not say there are no tasks at all", () => {
  expect(renderToStaticMarkup(<TaskList tasks={[]} spaces={[]} />)).toContain("Wala kay buluhaton karon");

  const subject = renderToStaticMarkup(<TaskList tasks={[]} spaces={[]} spaceId="biology" />);
  expect(subject).toContain("No tasks in this subject");
  expect(subject).not.toContain("Wala kay buluhaton karon");
});

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { FormatGroups } from "./format-groups";

const study = { id: "study", title: "module.study", list: <p>Reviewer</p> } as const;
const writing = { id: "writing", title: "module.writing", list: <p>Letter</p> } as const;

test("all groups show at first, with All picked", () => {
  const html = renderToStaticMarkup(<FormatGroups groups={[study, writing]} />);
  expect(html.match(/<button/g)).toHaveLength(3);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toMatch(/aria-pressed="true"[^>]*>(<[^>]*>)*All</);
  expect(html).toContain("Reviewer");
  expect(html).toContain("Letter");
});

test("one group has nothing to pick, so no buttons", () => {
  const html = renderToStaticMarkup(<FormatGroups groups={[study]} />);
  expect(html).not.toContain("<button");
  expect(html).toContain("Reviewer");
});

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { PlainKey } from "@/lib/text";
import { FormatGroups } from "./format-groups";

const group = (id: string, title: PlainKey, name: string) => ({
  id,
  title,
  heading: <h2>{id}</h2>,
  cards: [{ id: name, name, card: <p>{name}</p> }],
});
const study = group("study", "module.study", "Reviewer");
const writing = group("writing", "module.writing", "Letter");

test("all groups show at first, with All picked", () => {
  const html = renderToStaticMarkup(<FormatGroups userId="ana" groups={[study, writing]} />);
  expect(html.match(/<button/g)).toHaveLength(3);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toMatch(/aria-pressed="true"[^>]*>(<[^>]*>)*All</);
  expect(html).toContain("Reviewer");
  expect(html).toContain("Letter");
});

test("one group has nothing to pick, so no buttons", () => {
  const html = renderToStaticMarkup(<FormatGroups userId="ana" groups={[study]} />);
  expect(html).not.toContain("<button");
  expect(html).toContain("Reviewer");
});

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { PlainKey } from "@/lib/text";
import { endsInChip, FormatGroups } from "./format-groups";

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

test("the row of chips must end inside a chip, or hold them all", () => {
  // Chips of 100 px, 8 px apart, from 16 px: they end at 116, 224 and 332.
  const ends = (width: number) => endsInChip([68, 68, 68], 16, width);
  expect(ends(180)).toBe(true);
  expect(ends(120)).toBe(false); // in the gap
  expect(ends(130)).toBe(false); // only the edge of the second one shows
  expect(ends(215)).toBe(false); // only the edge of the second one is cut off
  expect(ends(348)).toBe(true); // room for all
});

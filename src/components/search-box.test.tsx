import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { matches, NothingFound, SearchList } from "./search-box";

test("a title matches with all the words, in any order, big or small, with or without accents", () => {
  expect(matches("Quiz with answer key", "KEY quiz")).toBe(true);
  expect(matches("Ulat ni Niña", "nina")).toBe(true);
  expect(matches("Ulat ni Nina", "niña")).toBe(true);
  expect(matches("Flashcards", "card")).toBe(true);
  expect(matches("Quiz with answer key", "quiz letter")).toBe(false);
});

test("nothing typed, or only spaces, matches all", () => {
  expect(matches("Letter", "")).toBe(true);
  expect(matches("Letter", "  ")).toBe(true);
});

test("signs are read as typed, not as a pattern", () => {
  expect(matches("Module 1 (copy).pdf", "(copy).")).toBe(true);
  expect(matches("Letter", ".*")).toBe(false);
});

test("the line says what was not found, and is empty else", () => {
  expect(renderToStaticMarkup(<NothingFound query="zzz" found={false} />)).toContain("zzz");
  expect(renderToStaticMarkup(<NothingFound query="zzz" found />)).toMatch(/><\/p>$/);
  expect(renderToStaticMarkup(<NothingFound query="" found={false} />)).toMatch(/><\/p>$/);
});

test("a list shows every card at first, under a named box", () => {
  const html = renderToStaticMarkup(
    <SearchList
      label="search.work"
      cards={[
        { id: "1", title: "Lab", card: <p>Lab</p> },
        { id: "2", title: "Letter", card: <p>Letter</p> },
      ]}
    />,
  );
  expect(html).toContain('aria-label="Search saved work"');
  expect(html.match(/<li/g)).toHaveLength(2);
});

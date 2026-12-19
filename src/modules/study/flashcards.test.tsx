import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Flashcards } from "./flashcards";

test("shows the first card's front, with the back hidden until asked", () => {
  const html = renderToStaticMarkup(
    <Flashcards text={"| Front | Back |\n|---|---|\n| Atom | The smallest part of an element. |\n| Ion | A charged atom. |"} />,
  );
  expect(html).toContain("Atom");
  expect(html).toContain("Card 1 of 2");
  expect(html).not.toContain("The smallest part of an element.");
});

test("shows nothing when the work has no cards", () => {
  expect(renderToStaticMarkup(<Flashcards text="No table here." />)).toBe("");
});

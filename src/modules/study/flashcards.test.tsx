import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { study } from ".";

const render = (text: string) =>
  renderToStaticMarkup(<>{study.workViews!.flashcards({ id: "1", text, aiOn: false })}</>);

test("shows the first card's front, with the back hidden until asked", () => {
  const html = render(
    "| Front | Back |\n|---|---|\n| Atom | The smallest part of an element. |\n| Ion | A charged atom. |",
  );
  expect(html).toContain("Atom");
  expect(html).toContain("Card 1 of 2");
  expect(html).not.toContain("The smallest part of an element.");
});

test("draws a formula on a card instead of showing its $ signs", () => {
  const html = render(
    "| Front | Back |\n|---|---|\n| Edges in a complete graph with $n$ vertices? | $$E = \\frac{n(n-1)}{2}$$ |",
  );
  expect(html).toContain('role="img" aria-label="n"');
  expect(html).toContain("<svg");
  expect(html).not.toContain("$n$");
});

test("shows nothing when the work has no cards", () => {
  expect(render("No table here.")).toBe("");
});

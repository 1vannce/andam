import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { study } from ".";

const render = (text: string) =>
  renderToStaticMarkup(<>{study.workViews!.quiz({ id: "1", text, aiOn: false })}</>);

const quiz =
  "## Test items\n1. Which makes food?\na) Nucleus\nb) Chloroplast\n2. Cells are alive.\n3. The cell's outer layer.\n## Answer key\n1. b\n2. True\n3. Cell membrane";

test("shows each item to answer, with the answers hidden", () => {
  const html = render(quiz);
  expect(html).toContain("Take the quiz");
  expect(html).toContain("Chloroplast");
  expect(html).toContain('type="radio"');
  expect(html).toContain("Check my answers");
  expect(html).not.toContain("Cell membrane");
});

test("draws formulas in questions and choices", () => {
  const html = render(
    "## Test items\n1. Edges with $n$ vertices?\n$$\nK_n\n$$\na) $n^2$\nb) $\\frac{n(n-1)}{2}$\n## Answer key\n1. b",
  );
  expect(html).toContain('aria-label="n"');
  expect(html).toContain('aria-label="K_n"');
  expect(html).toContain('aria-label="\\frac{n(n-1)}{2}"');
  expect(html).not.toContain("$n$");
});

test("shows nothing when the work has no answer key", () => {
  expect(render("1. A question")).toBe("");
});

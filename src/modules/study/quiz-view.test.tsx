import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { QuizView } from "./quiz-view";

const quiz =
  "## Test items\n1. Which makes food?\na) Nucleus\nb) Chloroplast\n2. Cells are alive.\n3. The cell's outer layer.\n## Answer key\n1. b\n2. True\n3. Cell membrane";

test("shows each item to answer, with the answers hidden", () => {
  const html = renderToStaticMarkup(<QuizView text={quiz} />);
  expect(html).toContain("Take the quiz");
  expect(html).toContain("b) Chloroplast");
  expect(html).toContain('type="radio"');
  expect(html).toContain("Check my answers");
  expect(html).not.toContain("Cell membrane");
});

test("shows nothing when the work has no answer key", () => {
  expect(renderToStaticMarkup(<QuizView text="1. A question" />)).toBe("");
});

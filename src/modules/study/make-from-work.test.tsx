import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { MakeFromWork } from "./make-from-work";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./actions", () => ({ makeFromWork: vi.fn() }));

test("offers flashcards and a quiz when the built-in AI is on", () => {
  const html = renderToStaticMarkup(<MakeFromWork workId="w" text="Notes" aiOn />);
  expect(html).toContain("Make flashcards");
  expect(html).toContain("Make a quiz");
});

test("shows nothing when the built-in AI is off", () => {
  expect(renderToStaticMarkup(<MakeFromWork workId="w" text="Notes" aiOn={false} />)).toBe("");
});

test("says a work is too long instead of offering the buttons", () => {
  const html = renderToStaticMarkup(<MakeFromWork workId="w" text={"x".repeat(12_001)} aiOn />);
  expect(html).toContain("too long for the free AI");
  expect(html).not.toContain("Make a quiz");
});

test("shows its buttons openly, with what goes to the AI above them", () => {
  const html = renderToStaticMarkup(
    <MakeFromWork workId="w" text="Notes" aiOn left="3 of 5 left today (Groq)" />,
  );
  expect(html).not.toContain("<details");
  expect(html).toContain("3 of 5 left today (Groq)");
  expect(html.indexOf("to Groq, a free AI service")).toBeGreaterThan(0);
  expect(html.indexOf("to Groq, a free AI service")).toBeLessThan(html.indexOf("Make flashcards"));
});

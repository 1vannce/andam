import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { MakeFromWork } from "./make-from-work";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./actions", () => ({ makeFromWork: vi.fn() }));

test("offers flashcards and a quiz when AI help is on", () => {
  const html = renderToStaticMarkup(<MakeFromWork workId="w" text="Notes" aiOn />);
  expect(html).toContain("Make flashcards");
  expect(html).toContain("Make a quiz");
});

test("shows nothing when AI help is off", () => {
  expect(renderToStaticMarkup(<MakeFromWork workId="w" text="Notes" aiOn={false} />)).toBe("");
});

test("says a work is too long instead of offering the buttons", () => {
  const html = renderToStaticMarkup(<MakeFromWork workId="w" text={"x".repeat(12_001)} aiOn />);
  expect(html).toContain("too long for AI help");
  expect(html).not.toContain("Make a quiz");
});

test("starts folded, with what goes to the AI said above its buttons", () => {
  const html = renderToStaticMarkup(<MakeFromWork workId="w" text="Notes" aiOn />);
  expect(html).toMatch(/<details><summary[^>]*>/);
  expect(html.indexOf("to Groq, a free AI service")).toBeGreaterThan(0);
  expect(html.indexOf("to Groq, a free AI service")).toBeLessThan(html.indexOf("Make flashcards"));
});

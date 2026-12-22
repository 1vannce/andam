import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { PLAIN, TEXT } from "@/lib/text";
import { FinishStamp } from "./finish-stamp";

test("the status region is on the page before a finish, so the line is read out", () => {
  expect(renderToStaticMarkup(<FinishStamp run={0} />)).toBe(
    '<div role="status" class="empty:hidden"></div>',
  );
});

test("a finish shows the stamp to the eye and the line to everyone", () => {
  const html = renderToStaticMarkup(<FinishStamp run={1}>Andam na!</FinishStamp>);
  expect(html).toMatch(/^<div role="status"/);
  expect(html).toContain('<div aria-hidden="true" class="finish-sheet ');
  expect(html).toMatch(/<svg [^>]*class="finish-stamp [^"]*text-primary/);
  // The sheet character, on its own card.
  expect(html).toMatch(/<svg viewBox="0 0 120 120" aria-hidden="true"/);
  expect(html).toContain("buddy-card");
  expect(html).toContain('<p class="text-base font-semibold">Andam na!</p>');
});

const css = readFileSync("src/app/globals.css", "utf8");
const seconds = (rule: string) => {
  const [, body] = css.match(new RegExp(`\\.${rule} \\{([^}]*)\\}`))!;
  const [, length, delay = "0"] = body.match(/animation: [\w-]+ ([\d.]+)s(?: ([\d.]+)s)?/)!;
  return Number(length) + Number(delay);
};

test("the moment is over in under 0.7 s", () => {
  expect(seconds("finish-sheet")).toBeLessThan(0.7);
  expect(seconds("finish-stamp")).toBeLessThan(0.7);
});

test("with reduced motion, the stamp and the character do not move", () => {
  const still = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  expect(still).toMatch(/::after \{\s*animation: none !important;/);
});

test("the finish line starts with Andam na!, or Ready! in plain words", () => {
  for (const text of Object.values(TEXT)) {
    const line = text["finish.download"]("Lab 7", "PDF");
    expect(line).toMatch(/^Andam na! /);
    expect(line).toContain("Lab 7");
    expect(line).toContain("PDF");
    expect(text["finish.sent"]).toMatch(/^Andam na! /);
  }
  expect(PLAIN.en["finish.sent"]).toMatch(/^Ready! /);
  expect(PLAIN.tl["finish.sent"]).toMatch(/^Handa na! /);
});

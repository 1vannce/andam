import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { TEXT } from "@/lib/text";
import { Bone, Skeleton } from "./skeleton";

test("a skeleton tells screen readers it is loading and hides its shapes from them", () => {
  const html = renderToStaticMarkup(
    <Skeleton>
      <Bone />
    </Skeleton>,
  );
  expect(html).toMatch(/^<div role="status" class="skeleton /);
  expect(html).toContain('<span class="sr-only">');
  expect(html).toContain('<div aria-hidden="true" class="space-y-8"><div class="bone ');
  expect(html).toContain('<p class="skeleton-late text-muted-foreground">');
  // Both lines are sent in every language.
  for (const { "common.loading": loading, "common.stillLoading": late } of Object.values(TEXT)) {
    expect(html).toContain(loading);
    expect(html).toContain(late);
  }
});

test("a bone can take another color", () => {
  const html = renderToStaticMarkup(<Bone className="bg-card" />);
  expect(html).toContain("bg-card");
  expect(html).not.toContain("bg-muted");
});

// The rules inside the reduced-motion block of globals.css.
const css = readFileSync("src/app/globals.css", "utf8");
const still = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));

test("with reduced motion, the shine is off but the skeleton still waits", () => {
  expect(still).toMatch(/\.bone::after \{\s*display: none;/);
  expect(still).toMatch(/\.skeleton \{\s*animation: skeleton-wait 0s 300ms backwards !important;/);
  expect(still).toMatch(/\.skeleton-late \{\s*animation: skeleton-wait 0s 4s backwards !important;/);
});

test("the reduced-motion waits match the normal ones", () => {
  const normal = css.slice(0, css.indexOf("@media (prefers-reduced-motion: reduce)"));
  expect(normal).toMatch(/\.skeleton \{\s*animation: skeleton-wait 0s 300ms backwards;/);
  expect(normal).toMatch(/\.skeleton-late \{\s*animation: skeleton-wait 0s 4s backwards;/);
});

import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import HomePage from "./page";

vi.mock("@/db");
vi.mock("@/lib/session");

test("home page greets, before any data loads", () => {
  const html = renderToStaticMarkup(
    <HomePage />,
  );
  expect(html).toContain("Kumusta");
  expect(html).toContain("Hi!");
  // The line of counts waits for the day, and keeps its height until then.
  expect(html).toContain('<p class="min-h-12 text-muted-foreground md:min-h-6"></p>');
});

test("home's character is hidden from screen readers, and the main button shows once at each width", () => {
  const html = renderToStaticMarkup(<HomePage />);
  expect(html).toMatch(/<svg viewBox="0 0 120 120" aria-hidden="true"/);
  // One in the card on a laptop, one under it on a phone. Only one of them shows.
  const starts = html.match(/<div class="[^"]*"><a class="[^"]*" href="\/formats"/g)!;
  expect(starts).toHaveLength(2);
  expect(starts[0]).toContain("max-md:hidden");
  expect(starts[1]).toMatch(/ md:hidden/);
});

test("home page shows card shapes, not a Loading line, while the subjects load", () => {
  const html = renderToStaticMarkup(
    <HomePage />,
  );
  expect(html).toContain('role="status"');
  expect(html).toContain("rounded-xl border-2 border-border bg-card");
  expect(html).not.toContain('<p class="text-muted-foreground">');
});

test("today's date is in the greeting card, above the greeting, at every width", () => {
  const html = renderToStaticMarkup(<HomePage />);
  // The line is empty until the day is known, and keeps its height.
  const date = '<p class="min-h-6 text-muted-foreground"></p>';
  expect(html.split(date)).toHaveLength(2);
  expect(html).toMatch(new RegExp(`<section class="[^"]*buddy-card[^"]*"><div class="[^"]*">${date}<h1`));
});

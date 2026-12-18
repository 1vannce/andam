import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import HomeLayout from "./layout";

vi.mock("@/db");
vi.mock("@/lib/session");

test("home page greets and asks what to make, before any data loads", () => {
  const html = renderToStaticMarkup(
    <HomeLayout params={Promise.resolve({})}>{null}</HomeLayout>,
  );
  expect(html).toContain("Kumusta");
  expect(html).toContain("Andam na ka?");
  expect(html).toContain("Hi!");
});

test("home page shows card shapes, not a Loading line, while the formats load", () => {
  const html = renderToStaticMarkup(
    <HomeLayout params={Promise.resolve({})}>{null}</HomeLayout>,
  );
  expect(html).toContain('role="status"');
  expect(html).toContain("rounded-xl border border-border bg-card");
  expect(html).not.toContain('<p class="text-muted-foreground">');
});

test("home's header has a labelled way to Settings", () => {
  const html = renderToStaticMarkup(
    <HomeLayout params={Promise.resolve({})}>{null}</HomeLayout>,
  );
  expect(html).toMatch(/<a [^>]*href="\/settings"[^>]*>.*?Settings.*?<\/a>/);
});

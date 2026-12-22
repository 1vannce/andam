import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import AppLayout from "./layout";

vi.mock("@/db");
vi.mock("@/lib/session");

test("on a phone, a gear beside the logo leads to Settings, with its name for screen readers", () => {
  const html = renderToStaticMarkup(
    <AppLayout params={Promise.resolve({})}>The page</AppLayout>,
  );
  const gear = html.match(/<header.*?Andam<\/a>(<a [^>]*href="\/settings"[^>]*>.*?<\/a>)/)![1];
  expect(gear).toMatch(/<svg[^>]* aria-hidden="true"/);
  expect(gear).toContain('<span class="sr-only">Settings</span>');
  // From 768 px the side menu has it.
  expect(gear).toContain("md:hidden");
});

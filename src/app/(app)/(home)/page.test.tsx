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
  expect(html).toContain("What are you making?");
});

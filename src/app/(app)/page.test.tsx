import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.mock("@/db");
vi.mock("@/lib/session");

test("home page shows the app name", () => {
  expect(renderToStaticMarkup(<Home />)).toContain("Andam</h1>");
});

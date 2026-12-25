import { existsSync, globSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "./manifest";

const { icons = [], shortcuts = [] } = manifest();

// The addresses of the pages in this folder. A folder in brackets, as (app), is not in them.
const PAGES = globSync("src/app/**/page.tsx").map(
  (file) =>
    "/" +
    file
      .split(/[\\/]/)
      .slice(2, -1)
      .filter((folder) => !folder.startsWith("("))
      .join("/"),
);

test("the shortcuts of the installed app open pages that exist", () => {
  expect(shortcuts.map(({ name, url }) => [name, url])).toEqual([
    ["Add task", "/tasks#add"],
    ["Write a note", "/items/new"],
  ]);
  for (const { url } of shortcuts) expect(PAGES).toContain(url.split("#")[0]);
});

test("every icon is a file in public", () => {
  const all = [...icons, ...shortcuts.flatMap(({ icons = [] }) => icons)];
  expect(all).toHaveLength(5);
  for (const { src } of all) expect(existsSync(`public${src}`), src).toBe(true);
});

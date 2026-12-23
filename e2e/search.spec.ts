import type { Page } from "@playwright/test";
import {
  copyPrompt,
  expect,
  formatCard,
  menu,
  openFormat,
  openFromMenu,
  openSettings,
  test,
} from "./fixtures";

const NOTHING = 'Nothing found for "zzz". Try another word.';
const box = (page: Page, name: string) => page.getByRole("searchbox", { name });
const recent = (page: Page) =>
  page.locator("section").filter({ has: page.getByRole("heading", { name: "Used lately" }) });

test("search on Formats filters as you type and works with the groups", async ({ home: page }) => {
  await page.goto("/formats");
  const search = box(page, "Search formats");
  const groups = page.getByRole("group", { name: "Show" });
  await search.fill("QUIZ key");
  await expect(formatCard(page, /./)).toHaveCount(1);
  await expect(formatCard(page, /^Quiz with answer key/)).toBeVisible();

  // Only the picked group is searched.
  await groups.getByRole("button", { name: "Writing" }).click();
  await expect(formatCard(page, /./)).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Nothing found" })).toBeVisible();
  await search.fill("letter");
  await expect(formatCard(page, /^Letter/)).toBeVisible();

  await groups.getByRole("button", { name: "All" }).click();
  await search.fill("zzz");
  await expect(page.getByText(NOTHING)).toBeVisible();
  await search.fill("");
  await expect(page.getByText(NOTHING)).toBeHidden();
  await expect(formatCard(page, /^Reviewer/)).toBeVisible();

  // Coming back to the page shows the whole list again.
  await search.fill("zzz");
  await openFromMenu(page, "Tasks");
  await expect(page).toHaveURL("/tasks");
  await menu(page, "Formats").click();
  await expect(search).toHaveValue("");
  await expect(formatCard(page, /^Reviewer/)).toBeVisible();
});

test("the last three formats opened are on top of Formats until sign-out", async ({ home: page }) => {
  await page.goto("/formats");
  await expect(formatCard(page, /^Letter/)).toBeVisible();
  await expect(recent(page)).toHaveCount(0);

  for (const name of ["Letter", "Reviewer", "Flashcards", "Script", "Reviewer"]) {
    await openFormat(page, new RegExp(`^${name}`));
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }
  // Without a reload too, on the page kept in memory.
  await menu(page, "Formats").click();
  await expect(recent(page).getByRole("link")).toHaveText([/^Reviewer/, /^Script/, /^Flashcards/]);
  await page.reload();
  await expect(recent(page).getByRole("link")).toHaveText([/^Reviewer/, /^Script/, /^Flashcards/]);

  // A search or a picked group is about the list below.
  await box(page, "Search formats").fill("script");
  await expect(recent(page)).toHaveCount(0);
  await box(page, "Search formats").fill("");
  await recent(page).getByRole("link", { name: "Script" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Script" })).toBeVisible();

  const kept = () => page.evaluate(() => Object.keys(localStorage).join());
  expect(await kept()).toContain("formats:recent");
  await openSettings(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  expect(await kept()).not.toContain("formats:recent");
});

test("search finds saved work and what to study by title", async ({ home: page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // More notes than Study shows before "See all", so a search must look past those.
  await openFormat(page, /^Simple notes/);
  await expect(page).toHaveURL(/\/fill\//);
  const format = page.url();
  for (const title of ["Oldest cell notes", "Two", "Three", "Four", "Five"]) {
    await page.goto(format);
    await page.getByLabel("What do you need made?").fill(title);
    await copyPrompt(page);
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("The answer").fill("Plants store energy.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }

  const found = page.getByRole("link", { name: /^Oldest cell notes/ });
  const other = page.getByRole("link", { name: /^Five/ });
  await page.goto("/study");
  await expect(other).toBeVisible();
  await expect(found).toHaveCount(0);
  await box(page, "Search notes, files and quizzes").fill("cell");
  await expect(found).toBeVisible();
  await expect(other).toHaveCount(0);
  await box(page, "Search notes, files and quizzes").fill("zzz");
  await expect(page.getByText(NOTHING)).toBeVisible();

  await page.goto("/items");
  await expect(other).toBeVisible();
  await box(page, "Search saved work").fill("notes OLD");
  await expect(found).toBeVisible();
  await expect(other).toHaveCount(0);
  await box(page, "Search saved work").fill("zzz");
  await expect(page.getByText(NOTHING)).toBeVisible();
});

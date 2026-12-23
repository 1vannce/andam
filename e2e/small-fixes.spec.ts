import type { Page } from "@playwright/test";
import { expect, menu, openSettings, test } from "./fixtures";

// Picked in Settings, so the account keeps it and a page load does not undo it.
async function choose(page: Page, language: string) {
  await openSettings(page);
  // Found by its address, since its name changes with the language.
  await page.locator('main a[href="/settings/language"]').filter({ visible: true }).click();
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.ok(),
  );
  await page.getByRole("radio", { name: language }).check();
  await saved;
}

test("an address with no page keeps the menu, in the user's language", async ({ home: page }) => {
  await page.goto("/nope/deeper");
  await expect(page.getByRole("heading", { level: 1, name: "This page is not here" })).toBeVisible();
  await expect(menu(page, "Study")).toBeVisible();

  await choose(page, "Tagalog");
  await page.goto("/nope");
  await expect(page.getByRole("heading", { level: 1, name: "Wala ang page na ito" })).toBeVisible();
});

test("the browser's form popup is in the app's language", async ({ home: page }) => {
  // Found by what they are, since their names change with the language.
  const open = page.getByRole("main").getByRole("button", { name: "Add task" });
  const field = page.locator("form input[required]");
  const add = page.locator("form button[type=submit]");
  const message = () => field.evaluate((input: HTMLInputElement) => input.validationMessage);

  await page.goto("/tasks");
  await open.click();
  await add.click();
  expect(await message()).toBe("Fill in this field.");

  // Only the first part of the date is typed.
  const date = page.locator("form input[type=date]");
  await date.pressSequentially("12");
  await field.fill("Finish the worksheet");
  await add.click();
  expect(await date.evaluate((input: HTMLInputElement) => input.validationMessage)).toBe(
    "This date is not complete or not valid.",
  );
  await date.fill("");
  await field.fill("");

  await field.fill("Finish the worksheet");
  expect(await message()).toBe("");

  await choose(page, "Bisaya");
  await page.goto("/tasks");
  await page.getByRole("main").getByRole("button").first().click();
  await add.click();
  expect(await message()).toBe("Sulati kini nga field.");

  // Enter submits too, and a filled field then goes through.
  await field.fill("Finish the worksheet");
  await field.press("Enter");
  await expect(page.getByText("Finish the worksheet").filter({ visible: true })).toBeVisible();
});

// How many lines the shown text of each matching part takes.
const lines = (page: Page, selector: string) =>
  page.locator(selector).filter({ visible: true }).evaluateAll((parts) =>
    parts.map((part) => {
      const tops = new Set<number>();
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        for (const rect of range.getClientRects()) tops.add(Math.round(rect.top));
      }
      return tops.size;
    }),
  );

test("a long class time and the menu names stay on one line", async ({ home: page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.locator("summary", { hasText: "Class times" }).click();
  await page.getByRole("textbox", { name: "Days" }).fill("Daily");
  await page.getByRole("textbox", { name: "Time" }).fill("10:30 AM-12:00 PM");
  await page.getByRole("button", { name: "Save class times" }).click();
  await expect(page.getByText("Class times saved.")).toBeVisible();

  for (const language of ["Bisaya", "Tagalog"]) {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await choose(page, language);
    await page.goto("/");
    await expect(page.getByText("10:30 AM-12:00 PM")).toBeVisible();
    expect(await lines(page, "main li p > span.inline-block"), language).toEqual([1]);
    // Tabs at the bottom of a phone, then the side rail of a tablet.
    for (const [width, links] of [[360, 5], [375, 5], [768, 8], [1024, 8]]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await lines(page, "nav li :is(a, button)"), `${language} at ${width} px`).toEqual(Array(links).fill(1));
    }
  }
});

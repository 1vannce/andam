import type { Page } from "@playwright/test";
import { expect, menu, openSettings, test } from "./fixtures";

// Picked in Settings, so the account keeps it and a page load does not undo it.
async function choose(page: Page, language: string) {
  await openSettings(page);
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.ok(),
  );
  await page.getByRole("radio", { name: language }).check();
  await saved;
}

test("an address with no page keeps the menu, in the user's language", async ({ home: page }) => {
  await page.goto("/nope/deeper");
  await expect(page.getByRole("heading", { level: 1, name: "This page is not here" })).toBeVisible();
  await expect(menu(page, "Tasks")).toBeVisible();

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

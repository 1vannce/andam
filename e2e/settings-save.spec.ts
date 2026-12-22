import type { Page } from "@playwright/test";
import { expect, menu, openSettings, test } from "./fixtures";

// Longer than any check below waits, so a page that only opens after the save fails.
const SLOW = 8000;

// Holds every server action, as a slow connection would.
async function slowSaves(page: Page) {
  await page.route("**/*", async (route) => {
    if (route.request().headers()["next-action"]) {
      await new Promise((done) => setTimeout(done, SLOW));
    }
    await route.continue();
  });
}

const settings = [
  { name: "look", path: "/settings/look", role: "radio", option: "Lavender" },
  { name: "language mix", path: "/settings/language", role: "combobox", option: "tl" },
  { name: "Bisaya touches", path: "/settings/language", role: "checkbox", option: "Bisaya touches" },
] as const;

for (const { name, path, role, option } of settings) {
  test(`another page opens while the ${name} is still saving`, async ({ home: page }) => {
    await openSettings(page);
    await page.locator(`main a[href="${path}"]`).filter({ visible: true }).click();
    await slowSaves(page);
    const saved = page.waitForResponse((response) => response.request().method() === "POST");

    const main = page.getByRole("main");
    if (role === "combobox") await main.getByRole(role).selectOption(option);
    else if (role === "checkbox") await main.getByRole(role, { name: option }).click();
    else await main.getByRole(role, { name: option }).check();
    await expect(page.getByRole("status").filter({ hasText: "Saving..." })).toBeVisible();

    await menu(page, "Home").click();
    // "Kumusta" turns into "Hi" with the Bisaya touches off.
    const home = page.getByRole("heading", { level: 1, name: /Sample!/ });
    await expect(home).toBeVisible({ timeout: 3000 });
    expect((await saved).ok()).toBe(true);
  });
}

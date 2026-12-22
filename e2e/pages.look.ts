import type { Page } from "@playwright/test";
import { LANGUAGE_NAMES } from "../src/lib/language";
import { MODE_NAMES, THEME_NAMES } from "../src/lib/look";
import { expect, openFormat, test } from "./fixtures";

// Saves a picture of each page in look/. See "Pictures of the screens" in e2e/README.md.

// Reads a comma list from the environment. "all" means every value the app has.
function choices(name: string, fallback: string, known?: string[]): string[] {
  const value = process.env[name] || fallback;
  if (value === "all" && known) return known;
  const list = value.split(",").map((part) => part.trim()).filter(Boolean);
  const wrong = known ? list.filter((part) => !known.includes(part)) : [];
  if (wrong.length) throw new Error(`${name}: ${wrong.join(", ")} is not one of ${known!.join(", ")}`);
  return list;
}

// Names without a leading slash, since Git Bash would turn "/tasks" into a Windows path.
const PAGES = choices("LOOK_PAGES", "home,spaces,items,tasks,formats,study,settings");
const WIDTHS = choices("LOOK_WIDTHS", "375,768,1024,1440").map(Number);
const THEMES = choices("LOOK_THEMES", "pink", Object.keys(THEME_NAMES));
const MODES = choices("LOOK_MODES", "light", Object.keys(MODE_NAMES));
const LANGUAGES = choices("LOOK_LANGUAGES", "en", Object.keys(LANGUAGE_NAMES));

if (WIDTHS.some((width) => !Number.isInteger(width) || width < 200)) {
  throw new Error("LOOK_WIDTHS takes widths in px, such as 375,1440");
}

// A class today, a task, and saved work, so the pages are not empty. All made up.
async function addSample(page: Page) {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.getByRole("textbox", { name: "Days" }).fill("Daily");
  await page.getByRole("textbox", { name: "Time" }).fill("7:30-9:00 AM");
  await page.getByRole("textbox", { name: "Room" }).fill("Room 301");
  await page.getByRole("button", { name: "Save class times" }).click();
  await expect(page.getByText("Class times saved.")).toBeVisible();

  await openFormat(page, /^Simple notes/);
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.getByLabel("What is the task?").fill("Cells and energy");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await page.getByLabel("Title").fill("Cells and energy");
  await page.getByLabel("The answer").fill("# Cells and energy\n\nPlants store energy as sugar.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cells and energy" })).toBeVisible();
}

test("pictures", async ({ home: page, context }) => {
  const total = PAGES.length * WIDTHS.length * THEMES.length * MODES.length * LANGUAGES.length;
  test.setTimeout(120_000 + total * 5_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  if (process.env.LOOK_MOTION === "reduce") await page.emulateMedia({ reducedMotion: "reduce" });
  await addSample(page);

  for (const name of PAGES) {
    await page.goto(name === "home" ? "/" : `/${name}`);
    await expect(page.getByRole("heading").filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    for (const language of LANGUAGES) {
      await page.evaluate((value) => window.setLanguage(value), language);
      for (const theme of THEMES) {
        for (const mode of MODES) {
          await page.evaluate((value) => window.setLook(value), `${theme}.${mode}`);
          for (const width of WIDTHS) {
            await page.setViewportSize({ width, height: 900 });
            // A window as tall as the page, so a phone's bottom bar covers nothing.
            const height = await page.evaluate(() => document.documentElement.scrollHeight);
            await page.setViewportSize({ width, height: Math.max(900, height) });
            await page.screenshot({
              path: `look/${name.replaceAll("/", "-")}-${width}-${theme}-${mode}-${language}.png`,
              // Finishes color changes and other effects first, so no picture is mid-change.
              animations: "disabled",
            });
          }
        }
      }
    }
  }
});

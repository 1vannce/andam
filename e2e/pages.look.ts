import { rmSync } from "node:fs";
import type { Page } from "@playwright/test";
import { LANGUAGE_NAMES } from "../src/lib/language";
import { MODES as ALL_MODES, THEMES as ALL_THEMES } from "../src/lib/choices";
import { copyPrompt, expect, openFormat, test } from "./fixtures";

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
const PAGES = choices("LOOK_PAGES", "home,spaces,subject,items,items/new,tasks,formats,formats/new,formats/new/copy,formats/new/empty,formats/share,formats/join,formats/sample,study,shelf,settings,settings/details,settings/look,settings/language,settings/help,settings/delete");
const WIDTHS = choices("LOOK_WIDTHS", "375,768,1024,1440").map(Number);
const THEMES = choices("LOOK_THEMES", "pink", [...ALL_THEMES]);
const MODES = choices("LOOK_MODES", "light", [...ALL_MODES]);
const LANGUAGES = choices("LOOK_LANGUAGES", "en", Object.keys(LANGUAGE_NAMES));

if (WIDTHS.some((width) => !Number.isInteger(width) || width < 200)) {
  throw new Error("LOOK_WIDTHS takes widths in px, such as 375,1440");
}

// A class today, a task, and saved work, so the pages are not empty. All made up.
// Returns the address of the subject with all of it, for the page named "subject".
async function addSample(page: Page): Promise<string> {
  // A course with an exam, for the exam review page.
  await page.goto("/course");
  await page.getByRole("radio", { name: "Accountancy" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/formats?try=1");

  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await expect(page).toHaveURL(/\/spaces\/./);
  const subject = new URL(page.url()).pathname;
  await page.locator("summary", { hasText: "Class times" }).click();
  await page.getByRole("textbox", { name: "Days" }).fill("Daily");
  await page.getByRole("textbox", { name: "Time" }).fill("7:30-9:00 AM");
  await page.getByRole("textbox", { name: "Room" }).fill("Room 301");
  await page.getByRole("button", { name: "Save class times" }).click();
  await expect(page.getByText("Class times saved.")).toBeVisible();

  // One to practice with and one to read, for the Study page.
  for (const [format, title] of [[/^Flashcards/, "Cell parts"], [/^Simple notes/, "Cells and energy"]] as const) {
    await openFormat(page, format);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await page.getByLabel("What do you need made?").fill(title);
    await copyPrompt(page);
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("The answer").fill(`# ${title}\n\nPlants store energy as sugar.`);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("textbox", { name: "Task", exact: true }).fill("Finish the worksheet");
  await page.getByLabel("Due date (optional)").fill("2020-01-15");
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.locator("form").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Finish the worksheet")).toBeVisible();
  return subject;
}

// Each page load ends by showing the look and language saved in the account, which would undo the
// ones chosen for a picture. This notes that moment on <html>, so the script can wait for it.
async function markAccountLook(page: Page) {
  await page.addInitScript(() => {
    let real: typeof window.setLook;
    Object.defineProperty(window, "setLook", {
      configurable: true,
      get: () => real && ((value: string) => {
        real(value);
        document.documentElement.dataset.lookReady = "yes";
      }),
      set: (value) => (real = value),
    });
  });
}

test("pictures", async ({ home: page, context }) => {
  const total = PAGES.length * WIDTHS.length * THEMES.length * MODES.length * LANGUAGES.length;
  test.setTimeout(120_000 + total * 5_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  if (process.env.LOOK_MOTION === "reduce") await page.emulateMedia({ reducedMotion: "reduce" });
  if (process.env.LOOK_CONTRAST === "more") await page.emulateMedia({ contrast: "more" });
  const subject = await addSample(page);
  await markAccountLook(page);
  rmSync("look", { recursive: true, force: true }); // no old picture can pass for a new one

  for (const name of PAGES) {
    const response = await page.goto(name === "home" ? "/" : name === "subject" ? subject : `/${name}`);
    expect(response?.ok(), `the page "${name}" opens`).toBe(true);
    await expect(page.locator("html[data-look-ready]")).toBeAttached();
    // LOOK_OPEN=1 opens every closed part, to see what is inside.
    if (process.env.LOOK_OPEN) {
      await expect(page.locator(".skeleton")).toHaveCount(0);
      await page.locator("details").evaluateAll((all) => all.forEach((one) => one.setAttribute("open", "")));
    }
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

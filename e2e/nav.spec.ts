import type { Page } from "@playwright/test";
import { expect, greeting, isWide, menu, openFromMenu, openSettings, test } from "./fixtures";

const more = (page: Page) =>
  page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" });
const plus = (page: Page) => page.getByRole("button", { name: "Add something new" });
const list = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });
const pick = async (page: Page, name: string) => {
  await plus(page).click();
  await list(page, "Add something new").getByRole("link", { name, exact: true }).click();
};
const title = (page: Page, name: string) =>
  expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
const taskField = (page: Page) => page.getByRole("textbox", { name: "Task", exact: true });

test("a laptop's side menu has every page, with no More and no round +", async ({
  home: page,
}) => {
  test.skip(!isWide(page), "only for a side menu");
  await expect(more(page)).toBeHidden();
  await expect(plus(page)).toBeHidden();
  await menu(page, "Notes").click();
  await title(page, "Notes");
  await openFromMenu(page, "Saved work");
  await title(page, "Saved work");
});

test("Home's card has today's date, and on a phone a gear at the top opens Settings", async ({
  home: page,
}) => {
  const card = page.locator("section").filter({ has: greeting(page) });
  // The other languages are in the page too, hidden.
  const date = card.getByText(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/);
  await expect(date.filter({ visible: true })).toHaveCount(1);
  const gear = page.getByRole("banner").locator(":scope > a[href='/settings']");
  if (isWide(page)) return expect(gear).toBeHidden();
  await expect(gear).toHaveAccessibleName("Settings");
  const box = (await gear.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  // At the right edge, in the row of the logo.
  expect(Math.round(box.x + box.width)).toBe(page.viewportSize()!.width - 16);
  const logo = (await page.getByRole("banner").getByRole("link", { name: "Andam" }).boundingBox())!;
  expect(Math.round(box.y + box.height / 2)).toBe(Math.round(logo.y + logo.height / 2));
  await gear.click();
  await title(page, "Settings");
});

test("a note written from Notes stays with Notes", async ({ home: page }) => {
  await menu(page, "Notes").click();
  await title(page, "Notes");
  await expect(page.getByText("No notes yet").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "Write a note" }).click();
  await title(page, "New note");
  await expect(menu(page, "Notes")).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("link", { name: "All notes" })).toBeVisible();

  await expect(page.getByRole("button", { name: "Bold" })).toBeEnabled();
  await page.getByLabel("Title").fill("Cell notes");
  await page.getByRole("textbox", { name: "Note", exact: true }).click();
  await page.keyboard.type("Plants make sugar.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await title(page, "Cell notes");
  await expect(menu(page, "Notes")).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Edit" }).click();
  await title(page, "Edit note");
  await expect(menu(page, "Notes")).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Cancel" }).click();

  // In Notes and, as before, in Saved work.
  await page.getByRole("link", { name: "All notes" }).filter({ visible: true }).click();
  await expect(page).toHaveURL("/notes");
  await expect(page.getByRole("link", { name: "Cell notes" })).toBeVisible();
  // Back on the note, a page kept from before, it is marked again.
  await page.goBack();
  await title(page, "Cell notes");
  await expect(menu(page, "Notes")).toHaveAttribute("aria-current", "true");
  await page.goForward();
  await title(page, "Notes");
  await openFromMenu(page, "Saved work");
  await title(page, "Saved work");
  await page.getByRole("link", { name: "Cell notes" }).click();
  await title(page, "Cell notes");

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL("/notes");
  await expect(page.getByText("No notes yet").filter({ visible: true })).toBeVisible();
});

test("work that is not a note is not in Notes", async ({ home: page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/formats");
  await page.getByRole("link", { name: /^Simple notes/ }).click();
  await page.getByLabel("What is the task?").fill("Cells");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await page.getByLabel("Title").fill("From the AI");
  await page.getByLabel("The answer").fill("# Cells\n\nPlants store energy.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await title(page, "From the AI");
  await expect(page.getByRole("link", { name: "All saved work" })).toBeVisible();
  await expect(menu(page, "Notes")).not.toHaveAttribute("aria-current");
  const current = isWide(page) ? menu(page, "Saved work") : more(page);
  await expect(current).toHaveAttribute("aria-current", "true");
  await page.goto("/notes");
  await expect(page.getByText("No notes yet").filter({ visible: true })).toBeVisible();
});

test.describe("on a phone", () => {
  test.beforeEach(({ page }) => {
    test.skip(isWide(page), "only for a bottom bar");
  });

  test("More opens, closes and works from the keyboard", async ({ home: page }) => {
    const opened = list(page, "More");
    await more(page).click();
    await expect(more(page)).toHaveAttribute("aria-expanded", "true");
    await expect(opened.getByRole("link")).toHaveText(
      ["Tasks", "Formats", "Saved work", "Settings"],
      { useInnerText: true },
    );
    // A tap elsewhere closes it.
    await greeting(page).click();
    await expect(opened).toBeHidden();

    await more(page).focus();
    await page.keyboard.press("Enter");
    await expect(opened.getByRole("link", { name: "Tasks" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(opened.getByRole("link", { name: "Formats" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(opened).toBeHidden();
    await expect(more(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(opened.getByRole("link", { name: "Tasks" })).toBeFocused();
    await page.keyboard.press("Enter");
    await title(page, "Tasks");
    await expect(opened).toBeHidden();
    await expect(more(page)).toHaveAttribute("aria-current", "true");
    await more(page).click();
    await expect(opened.getByRole("link", { name: "Tasks" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    // The phone's Back closes it too, and it does not come back open.
    await page.goBack();
    await expect(greeting(page)).toBeVisible();
    await expect(opened).toBeHidden();
    await page.goForward();
    await title(page, "Tasks");
    await expect(opened).toBeHidden();
  });

  test("the round + starts a note, a format or a task", async ({ home: page }) => {
    await pick(page, "Write a note");
    await title(page, "New note");
    await expect(plus(page)).toHaveCount(0);

    await menu(page, "Study").click();
    await title(page, "Study");
    await pick(page, "Use a format");
    await title(page, "Formats");
    await expect(plus(page)).toHaveCount(0);

    await menu(page, "Subjects").click();
    await title(page, "Subjects");
    await pick(page, "Add a task");
    await title(page, "Tasks");
    await expect(taskField(page)).toBeFocused();
    // The mark is off the address, so a reload starts with the form closed.
    await expect(page).toHaveURL("/tasks");

    // Already on Tasks with a form open, what was typed stays.
    await taskField(page).fill("Finish the worksheet");
    await pick(page, "Add a task");
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("Finish the worksheet");
    await page.locator("form").getByRole("button", { name: "Add task" }).click();
    await expect(page.getByText("Finish the worksheet").filter({ visible: true })).toBeVisible();
    await expect(taskField(page)).toHaveCount(0);
    // The same for a task that is being changed.
    await page.getByRole("button", { name: "Edit Finish the worksheet" }).click();
    await taskField(page).fill("Finish the lab worksheet");
    await pick(page, "Add a task");
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("Finish the lab worksheet");
    await page.getByRole("button", { name: "Cancel" }).click();
    await pick(page, "Add a task");
    await expect(taskField(page)).toHaveValue("");

    await page.reload();
    await title(page, "Tasks");
    await expect(page.getByText("Finish the worksheet").filter({ visible: true })).toBeVisible();
    await expect(taskField(page)).toHaveCount(0);
  });

  test("the + opens a task form after a delete, and one in the closed done list", async ({
    home: page,
  }) => {
    const add = async (title: string) => {
      await pick(page, "Add a task");
      await taskField(page).fill(title);
      await page.locator("form").getByRole("button", { name: "Add task" }).click();
      await expect(taskField(page)).toHaveCount(0);
    };
    await add("Old task");
    await page.getByRole("button", { name: "Edit Old task" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await expect(taskField(page)).toHaveCount(0);
    await pick(page, "Add a task");
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("");
    await page.getByRole("button", { name: "Cancel" }).click();

    await add("Done task");
    await page.getByRole("checkbox", { name: /Done task/ }).check();
    const done = page.locator("summary").filter({ visible: true });
    await done.click();
    await page.getByRole("button", { name: "Edit Done task" }).click();
    await done.click();
    await expect(taskField(page)).toBeHidden();
    await pick(page, "Add a task");
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("Done task");
  });

  test("a task form opened by the + is not covered by the page tour", async ({ home: page }) => {
    await openSettings(page);
    await page.getByRole("link", { name: /^Help/ }).click();
    await page.getByRole("button", { name: "Show the tours again" }).click();
    const bubble = page.getByRole("dialog", { name: "Page tour" });
    await bubble.getByRole("button", { name: "Skip" }).click();

    await pick(page, "Add a task");
    await expect(taskField(page)).toBeFocused();
    // Longer than the tour takes to start on a loaded page.
    await page.waitForTimeout(500);
    await expect(bubble).toHaveCount(0);
    await expect(taskField(page)).toBeFocused();
    await page.getByRole("button", { name: "Cancel" }).click();
    // Not in the middle of this visit either, but on the next one.
    await page.waitForTimeout(500);
    await expect(bubble).toHaveCount(0);
    await menu(page, "Home").click();
    await openFromMenu(page, "Tasks");
    await expect(bubble).toContainText("Add a task with its due date.");
  });

  test("the bar and the + are big enough to tap, and cover nothing at the end", async ({
    home: page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const targets = page.locator("header nav li :is(a, button)").filter({ visible: true });
    for (const target of [...(await targets.all()), plus(page)]) {
      const box = (await target.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
    }
    await more(page).click();
    for (const link of await list(page, "More").getByRole("link").all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    await page.keyboard.press("Escape");

    await expect(page.locator(".skeleton")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const button = (await plus(page).boundingBox())!;
    const end = await page
      .locator("main > div > div")
      .filter({ visible: true })
      .evaluate((content) => content.getBoundingClientRect().bottom);
    expect(end).toBeLessThanOrEqual(button.y + 1);
  });
});

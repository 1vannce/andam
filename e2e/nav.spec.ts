import type { Page } from "@playwright/test";
import { copyPrompt, expect, gear, greeting, isWide, menu, openFromMenu, openSettings, test } from "./fixtures";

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
// The way back to Study at the top of a note, not the link in the menu.
const back = (page: Page) =>
  page.getByRole("main").getByRole("link", { name: "Study", exact: true }).filter({ visible: true });
// The + is only on Home.
const addFromHome = async (page: Page) => {
  await menu(page, "Home").click();
  await pick(page, "Add a task");
};
const taskField = (page: Page) => page.getByRole("textbox", { name: "Task", exact: true });

test("the Add task shortcut opens the form when Tasks is already open", async ({ home: page }) => {
  await openFromMenu(page, "Tasks");
  await title(page, "Tasks");
  // A phone can reuse the open window, so only the end of the address changes.
  const shortcut = () => page.evaluate(() => { window.location.hash = "add"; });
  for (const time of ["first", "second"]) {
    await shortcut();
    await expect(taskField(page), `${time} time`).toBeFocused();
    await expect(page).toHaveURL(/\/tasks$/);
    if (time === "first") await page.getByRole("button", { name: "Cancel" }).click();
  }
  // With the form open, what was typed stays.
  await taskField(page).fill("Lab report");
  await shortcut();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(taskField(page)).toHaveValue("Lab report");
  await expect(taskField(page)).toBeFocused();
});

test("a laptop's side menu has every page, with no More and no round +", async ({
  home: page,
}) => {
  test.skip(!isWide(page), "only for a side menu");
  await expect(more(page)).toBeHidden();
  await expect(plus(page)).toBeHidden();
  await menu(page, "Study").click();
  await title(page, "Study");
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
  if (isWide(page)) return expect(gear(page)).toBeHidden();
  await expect(gear(page)).toHaveAccessibleName("Settings");
  const box = (await gear(page).boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  // At the right edge, in the row of the logo.
  expect(Math.round(box.x + box.width)).toBe(page.viewportSize()!.width - 16);
  const logo = (await page.getByRole("banner").getByRole("link", { name: "Andam" }).boundingBox())!;
  expect(Math.round(box.y + box.height / 2)).toBe(Math.round(logo.y + logo.height / 2));
  await expect(gear(page)).not.toHaveAttribute("aria-current");
  await gear(page).click();
  await title(page, "Settings");
  await expect(gear(page)).toHaveAttribute("aria-current", "page");
});

test("a tap on the gear before the rest of the menu has started breaks nothing", async ({
  home: page,
}) => {
  test.skip(isWide(page), "only for a phone's gear");
  // React starts the gear before the bottom bar. This taps it as soon as it is ready, which
  // is too early for the bar about half of the time, so it goes through this a few times.
  await page.addInitScript(() => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      const gear = document.querySelector<HTMLElement>("header > a[href='/settings']");
      const ready = gear && Object.keys(gear).some((key) => key.startsWith("__reactProps"));
      if (ready) gear.click();
      else port2.postMessage(null);
    };
    port2.postMessage(null);
  });
  for (let i = 0; i < 10; i++) {
    await page.goto("/", { waitUntil: "commit" });
    await title(page, "Settings");
    // The bar has caught up with the new page. `pageErrors` fails the test on a mismatch.
    await expect(gear(page)).toHaveAttribute("aria-current", "page");
    await expect(plus(page)).toHaveCount(0);
  }
});

test("a note written from Study stays with Study", async ({ home: page }) => {
  await menu(page, "Study").click();
  await title(page, "Study");
  await expect(page.getByText("Nothing to study yet").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "Write a note" }).click();
  await title(page, "New note");
  await expect(menu(page, "Study")).toHaveAttribute("aria-current", "true");
  await expect(back(page)).toBeVisible();

  await expect(page.getByRole("button", { name: "Bold" })).toBeEnabled();
  await page.getByLabel("Title").fill("Cell notes");
  await page.getByRole("textbox", { name: "Note", exact: true }).click();
  await page.keyboard.type("Plants make sugar.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await title(page, "Cell notes");
  await expect(menu(page, "Study")).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Edit" }).click();
  await title(page, "Edit note");
  await expect(menu(page, "Study")).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Cancel" }).click();

  // On Study and, as before, in Saved work.
  await back(page).click();
  await expect(page).toHaveURL("/study");
  await expect(page.getByRole("link", { name: "Cell notes" })).toBeVisible();
  // Back on the note, a page kept from before, it is marked again.
  await page.goBack();
  await title(page, "Cell notes");
  await expect(menu(page, "Study")).toHaveAttribute("aria-current", "true");
  await page.goForward();
  await title(page, "Study");
  await openFromMenu(page, "Saved work");
  await title(page, "Saved work");
  await page.getByRole("link", { name: "Cell notes" }).click();
  await title(page, "Cell notes");

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL("/study");
  await expect(page.getByText("Nothing to study yet").filter({ visible: true })).toBeVisible();
});

test("an old link to Notes leads to Study", async ({ home: page }) => {
  await page.goto("/notes");
  await expect(page).toHaveURL("/study");
  await title(page, "Study");
});

test("work that is not a note stays with Saved work", async ({ home: page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/formats");
  await page.getByRole("link", { name: /^Simple notes/ }).click();
  await page.getByLabel("What do you need made?").fill("Cells");
  await copyPrompt(page);
  await page.getByLabel("Title").fill("From the AI");
  await page.getByLabel("The answer").fill("# Cells\n\nPlants store energy.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await title(page, "From the AI");
  await expect(page.getByRole("link", { name: "All saved work" })).toBeVisible();
  await expect(menu(page, "Study")).not.toHaveAttribute("aria-current");
  const current = isWide(page) ? menu(page, "Saved work") : more(page);
  await expect(current).toHaveAttribute("aria-current", "true");
  // Study shows it too, to read.
  await page.goto("/study");
  await expect(page.getByRole("link", { name: /^From the AI/ })).toBeVisible();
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
      ["Tasks", "Saved work"],
      { useInnerText: true },
    );
    // A tap elsewhere closes it.
    await greeting(page).click();
    await expect(opened).toBeHidden();

    await more(page).focus();
    await page.keyboard.press("Enter");
    await expect(opened.getByRole("link", { name: "Tasks" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(opened.getByRole("link", { name: "Saved work" })).toBeFocused();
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

  test("the round + on Home starts a note, a format or a task", async ({ home: page }) => {
    await pick(page, "Write a note");
    await title(page, "New note");
    await expect(plus(page)).toHaveCount(0);

    await menu(page, "Study").click();
    await title(page, "Study");
    await expect(plus(page)).toHaveCount(0);

    await menu(page, "Home").click();
    await pick(page, "Use a format");
    await title(page, "Formats");
    await expect(plus(page)).toHaveCount(0);

    await menu(page, "Subjects").click();
    await title(page, "Subjects");
    await expect(plus(page)).toHaveCount(0);

    await addFromHome(page);
    await title(page, "Tasks");
    await expect(taskField(page)).toBeFocused();
    // The mark is off the address, so a reload starts with the form closed.
    await expect(page).toHaveURL("/tasks");

    // Back from Home with the form still open, what was typed stays.
    await expect(plus(page)).toHaveCount(0);
    await taskField(page).fill("Finish the worksheet");
    await addFromHome(page);
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("Finish the worksheet");
    await page.locator("form").getByRole("button", { name: "Add task" }).click();
    await expect(page.getByText("Finish the worksheet").filter({ visible: true })).toBeVisible();
    await expect(taskField(page)).toHaveCount(0);
    // The same for a task that is being changed.
    await page.getByRole("button", { name: "Edit Finish the worksheet" }).click();
    await taskField(page).fill("Finish the lab worksheet");
    await addFromHome(page);
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("Finish the lab worksheet");
    await page.getByRole("button", { name: "Cancel" }).click();
    await addFromHome(page);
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
      await addFromHome(page);
      await taskField(page).fill(title);
      await page.locator("form").getByRole("button", { name: "Add task" }).click();
      await expect(taskField(page)).toHaveCount(0);
    };
    await add("Old task");
    await page.getByRole("button", { name: "Edit Old task" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await expect(taskField(page)).toHaveCount(0);
    await addFromHome(page);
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
    await addFromHome(page);
    await expect(taskField(page)).toBeFocused();
    await expect(taskField(page)).toHaveValue("Done task");
  });

  test("a task form opened by the + is not covered by the page tour", async ({ home: page }) => {
    await openSettings(page);
    await page.getByRole("link", { name: /^Help/ }).click();
    await page.getByRole("button", { name: "Show the tours again" }).click();
    const bubble = page.getByRole("dialog", { name: "Page tour" });
    await bubble.getByRole("button", { name: "Skip" }).click();
    await menu(page, "Home").click();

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

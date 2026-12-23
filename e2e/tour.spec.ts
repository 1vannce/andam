import {
  copyPrompt,
  expect,
  greeting,
  menu,
  openFormat,
  openFromMenu,
  openSettings,
  signIn,
  test,
  type Student,
} from "./fixtures";
import type { Page } from "@playwright/test";

const bubble = (page: Page) => page.getByRole("dialog", { name: "Page tour" });

// A new person past the welcome message, on Subjects with the invite on the screen. Home has
// no tour, so none is offered there.
async function firstVisit(page: Page, student: Student) {
  await signIn(page, student.email);
  await page.getByRole("button", { name: "Open Andam" }).click();
  await expect(greeting(page)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await menu(page, "Subjects").click();
  await expect(page.getByRole("dialog", { name: "New here?" })).toBeVisible();
}

test("Show me around shows each page's tour once", async ({ page, nextStudent }) => {
  await firstVisit(page, await nextStudent());
  await page.getByRole("button", { name: "Show me around" }).click();

  await expect(bubble(page)).toContainText("Step 1 of 3");
  await expect(bubble(page)).toContainText("Set up all subjects from your study load PDF.");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Or add one by name.");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Open a subject for its teacher");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(bubble(page)).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Subjects" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The next page has its own. A box that gets the focus ends it, and typing goes on.
  await menu(page, "Formats").click();
  await expect(bubble(page)).toContainText("Each card is the layout of one kind of task.");
  const search = page.getByRole("searchbox");
  await search.click();
  await expect(bubble(page)).toHaveCount(0);
  await expect(search).toBeFocused();
});

test("the three steps are on Home and a format's page until they are hidden", async ({
  home: page,
}) => {
  const steps = page.getByRole("region", { name: "How Andam works" }).filter({ visible: true });
  await expect(steps).toBeVisible();
  await openFormat(page, /^Letter/);
  await expect(steps.getByRole("listitem")).toHaveText(
    [/Type your task\./, /Send it to your AI chat\./, /Paste the answer back\./],
    { useInnerText: true },
  );

  // Nothing covers the box for the task on a small phone.
  await page.setViewportSize({ width: 375, height: 667 });
  const task = page.getByLabel("What do you need made?");
  await task.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const uncovered = await task.evaluate((box) => {
    box.scrollIntoView({ block: "center" });
    const { left, top, width, height } = box.getBoundingClientRect();
    return [0.1, 0.5, 0.9].map(
      (part) => document.elementFromPoint(left + width / 2, top + height * part) === box,
    );
  });
  expect(uncovered).toEqual([true, true, true]);

  await steps.getByRole("button", { name: "Hide the three steps" }).click();
  await expect(steps).toHaveCount(0);
  await page.goto("/");
  await expect(greeting(page)).toBeVisible();
  await page.waitForTimeout(300);
  await expect(steps).toHaveCount(0);

  // They come back with the tours.
  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  await page.getByRole("button", { name: "Show the tours again" }).click();
  await expect(bubble(page)).toContainText("Step 1 of 3");
  await page.keyboard.press("Escape");
  await menu(page, "Home").click();
  await expect(steps).toBeVisible();
});

test("a saved work's bubble is above what it points at", async ({ home: page }) => {
  await openFormat(page, /^Letter/);
  await page.getByLabel("What do you need made?").fill("A letter");
  await copyPrompt(page);
  await page.getByLabel("Title").fill("My letter");
  await page.getByLabel("The answer").fill("# Letter\n\nDear [BLANK: name],");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My letter" })).toBeVisible();

  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  await page.locator("summary", { hasText: "Pick one page" }).click();
  await page.getByRole("button", { name: "Show the Saved work tour again" }).click();
  await expect(page.getByText("Open a saved work, and its tour starts.")).toBeVisible();
  await page.getByRole("link", { name: /My letter/ }).click();
  await expect(bubble(page)).toContainText("Fill in the parts marked BLANK yourself.");
  await expect(async () => {
    const box = (await bubble(page).boundingBox())!;
    const target = (await page.locator("[data-tour-on]").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(target.y);
  }).toPass();
});

test("the bubble on Formats moves to a card that shows when the filter takes its card out", async ({
  page,
  nextStudent,
}) => {
  await firstVisit(page, await nextStudent());
  await page.getByRole("button", { name: "Show me around" }).click();
  await expect(bubble(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await menu(page, "Formats").click();
  await expect(bubble(page)).toContainText("Each card is the layout of one kind of task.");

  const writing = page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Writing" });
  await writing.click();
  const card = page.getByRole("listitem").filter({ hasText: "Answer cleanup" });
  await expect(card).toHaveAttribute("data-tour-on", "");
  // The same step, right under or above that card and all on the screen.
  await expect(bubble(page)).toContainText("Step 1 of 2");
  await expect(bubble(page)).toBeInViewport({ ratio: 1 });
  await expect(async () => {
    const [box, at] = [(await bubble(page).boundingBox())!, (await card.boundingBox())!];
    const gap = Math.max(box.y - at.y - at.height, at.y - box.y - box.height);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(24);
  }).toPass();
  // The focus stays on the button that was pressed.
  await expect(writing).toBeFocused();

  await page.getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Make your own.");
});

test("Skip turns tours off, and Settings shows one or all again", async ({
  page,
  nextStudent,
}) => {
  await firstVisit(page, await nextStudent());
  await page.getByRole("button", { name: "Skip" }).click();
  await menu(page, "Formats").click();
  await expect(page.getByRole("heading", { level: 1, name: "Formats" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(bubble(page)).toHaveCount(0);

  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  // The status line in the tour list, on a page whose tour was not shown again.
  const tours = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { level: 2, name: "How Andam works" }) });
  await page.locator("summary", { hasText: "Pick one page" }).click();
  await expect(tours.getByRole("listitem").filter({ hasText: "Formats" })).toContainText(
    "Turned off",
    { useInnerText: true },
  );
  await page.getByRole("button", { name: "Show the Subjects tour again" }).click();
  await expect(page).toHaveURL("/spaces");
  await expect(bubble(page)).toContainText("Set up all subjects from your study load PDF.");
  // Skip in a bubble ends only this page's tour.
  await bubble(page).getByRole("button", { name: "Skip" }).click();
  await expect(bubble(page)).toHaveCount(0);
  await openFromMenu(page, "Tasks");
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(bubble(page)).toHaveCount(0);

  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  await page.getByRole("button", { name: "Show the tours again" }).click();
  await expect(page).toHaveURL("/spaces");
  await expect(bubble(page)).toContainText("Step 1 of 3");
  await bubble(page).getByRole("button", { name: "Skip" }).click();
  await openFromMenu(page, "Tasks");
  await expect(bubble(page)).toContainText("Add a task with its due date.");
});

test("Settings lists what changes per subject in one line", async ({ home: page }) => {
  await openSettings(page);
  await page.getByRole("link", { name: /^My details/ }).click();
  await expect(
    page.getByText("Teacher, subject code and group are filled on each subject's page."),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Teacher", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Go to Subjects" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Subjects" })).toBeVisible();
});

test("the Subjects tour points at both header buttons, then a subject", async ({ home: page }) => {
  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  await page.locator("summary", { hasText: "Pick one page" }).click();
  await page.getByRole("button", { name: "Show the Subjects tour again" }).click();
  await expect(page).toHaveURL("/spaces");
  await expect(bubble(page)).toContainText("Step 1 of 3");
  await expect(page.getByRole("link", { name: "Set up from your study load" })).toHaveAttribute(
    "data-tour-on",
  );
  await bubble(page).getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Or add one by name.");
  const add = page.getByRole("button", { name: "Add a subject" });
  await expect(add).toHaveAttribute("data-tour-on");

  await bubble(page).getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Open a subject");
  await expect(page.locator("li[data-tour-on]")).toContainText("Sample Biology");

  // The button opens the name box. The box gets the focus, which ends the tour.
  await add.click();
  await expect(page.getByLabel("Name of the new subject")).toBeFocused();
  await expect(bubble(page)).toHaveCount(0);
});

test("a slow press on Add a subject still opens the box during the tour", async ({ home: page }) => {
  // No smooth scroll and a short screen, so the page jumps as soon as the tour moves on.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 500 });
  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  await page.locator("summary", { hasText: "Pick one page" }).click();
  await page.getByRole("button", { name: "Show the Subjects tour again" }).click();
  await bubble(page).getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Or add one by name.");

  await page.getByRole("button", { name: "Add a subject" }).hover();
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(page.getByLabel("Name of the new subject")).toBeFocused();
  await expect(bubble(page)).toHaveCount(0);
});

test("Home's Add a subject keeps the focus in the name box, and the tour waits", async ({
  home: page,
}) => {
  for (const name of ["Sample Biology", "Sample Physics"]) {
    await page.goto("/spaces");
    await page.getByRole("link", { name, exact: true }).click();
    await page.locator("summary", { hasText: "Rename or archive" }).click();
    await page.getByRole("button", { name: `Archive ${name}` }).click();
    await expect(page.getByRole("button", { name: `Restore ${name}` })).toBeVisible();
  }
  await openSettings(page);
  await page.getByRole("link", { name: /^Help/ }).click();
  await page.getByRole("button", { name: "Show the tours again" }).click();
  await menu(page, "Home").click();

  await page.getByRole("link", { name: "Add a subject" }).click();
  const box = page.getByLabel("Name of the new subject");
  await expect(box).toBeFocused();
  // Longer than the tour takes to start on a loaded page.
  await page.waitForTimeout(500);
  await expect(bubble(page)).toHaveCount(0);
  await expect(box).toBeFocused();

  // Once the box closes, the tour has both header buttons to point at.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(bubble(page)).toContainText("Step 1 of 2");
});

import {
  expect,
  greeting,
  menu,
  openFromMenu,
  openSettings,
  signIn,
  test,
  type Student,
} from "./fixtures";
import type { Page } from "@playwright/test";

const bubble = (page: Page) => page.getByRole("dialog", { name: "Page tour" });

// A new person past the welcome message, with the invite on the screen.
async function firstVisit(page: Page, student: Student) {
  await signIn(page, student.email);
  await page.getByRole("button", { name: "Open Andam" }).click();
  await expect(page.getByRole("dialog", { name: "New here?" })).toBeVisible();
  // The welcome left nothing focused, so a keyboard starts at the invite.
  await expect(page.getByRole("dialog", { name: "New here?" })).toBeFocused();
}

test("Show me around shows each page's tour once", async ({ page, nextStudent }) => {
  await firstVisit(page, await nextStudent());
  await page.getByRole("button", { name: "Show me around" }).click();

  await expect(bubble(page)).toContainText("Step 1 of 3");
  await expect(bubble(page)).toContainText("Today's classes and what is due show here.");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Your subjects.");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Start here: pick a format.");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(bubble(page)).toHaveCount(0);

  await page.reload();
  await expect(greeting(page)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The next page has its own, and using the real part counts as Next.
  await menu(page, "Formats").click();
  await expect(bubble(page)).toContainText("Each card is the layout of one kind of task.");
  await page.getByRole("link", { name: /^Lab worksheet/ }).click();
  await expect(bubble(page)).toContainText("Pick the subject.");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(bubble(page)).toContainText("Type what the task is.");
  const task = page.getByLabel("What do you need made?");
  await task.click();
  await expect(bubble(page)).toContainText("See what goes to your AI chat, then send it.");
  // Typing goes on: the new bubble does not take the focus.
  await expect(task).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(bubble(page)).toHaveCount(0);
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

test("the invite takes the focus once, not again on coming back", async ({
  page,
  nextStudent,
}) => {
  await firstVisit(page, await nextStudent());
  await openFromMenu(page, "Tasks");
  await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
  // Home was kept, hidden, with its invite still open. Nothing has the focus when it
  // comes back, as after a tap on an empty spot, so only "once" keeps it in place.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.goBack();
  await expect(greeting(page)).toBeVisible();
  const invite = page.getByRole("dialog", { name: "New here?" }).filter({ visible: true });
  await expect(invite).toBeVisible();
  // Two frames after Home shows again, its effects have run: the focus stays put.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect(invite).not.toBeFocused();
});

test("Skip turns tours off, and Settings shows one or all again", async ({
  page,
  nextStudent,
}) => {
  await firstVisit(page, await nextStudent());
  await page.getByRole("button", { name: "Skip" }).click();
  await menu(page, "Subjects").click();
  await expect(page.getByRole("heading", { level: 1, name: "Subjects" })).toBeVisible();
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
  await expect(greeting(page)).toBeVisible();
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

  // Using the button opens the name box and counts as Next. The box keeps the focus.
  await add.click();
  await expect(bubble(page)).toContainText("Open a subject");
  await expect(page.locator("li[data-tour-on]")).toContainText("Sample Biology");
  await expect(page.getByLabel("Name of the new subject")).toBeFocused();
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
  await expect(bubble(page)).toContainText("Open a subject");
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
  await expect(bubble(page)).toContainText("Step 1 of 2");
  await bubble(page).getByRole("button", { name: "Skip" }).click();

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

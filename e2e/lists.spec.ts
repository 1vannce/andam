import { PDFDocument, StandardFonts } from "pdf-lib";
import {
  expect,
  formatCard,
  isWide,
  menu,
  openFormat,
  openFromMenu,
  openSettings,
  signOut,
  test,
} from "./fixtures";
import { FIRST_NAME } from "./settings";

test("a Space can be added, renamed, archived and restored", async ({ home: page }) => {
  await menu(page, "Subjects").click();
  const add = page.getByRole("button", { name: "Add a subject" });
  const box = page.getByLabel("Name of the new subject");
  await expect(box).toHaveCount(0);

  // By keyboard: the box opens with the focus in it, and Cancel gives the focus back.
  await add.press("Enter");
  await expect(box).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).press("Enter");
  await expect(box).toHaveCount(0);
  await expect(add).toBeFocused();

  await add.press("Enter");
  await box.fill("Thesis group");
  await box.press("Enter");
  await expect(page.getByRole("link", { name: "Thesis group" })).toBeVisible();
  // It stays open and empty for the next one.
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();

  // Renaming and archiving are on the subject's own page.
  await page.getByRole("link", { name: "Thesis group" }).click();
  await page.locator("summary", { hasText: "Rename or archive" }).click();
  await page.getByRole("button", { name: "Rename Thesis group" }).click();
  await page.getByLabel("New name for Thesis group").fill("Research");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Research" })).toBeVisible();
  await page.getByRole("button", { name: "Archive Research" }).click();
  await expect(page.getByRole("button", { name: "Restore Research" })).toBeVisible();
  await expect(page.getByText("This subject is archived")).toBeVisible();

  // A fresh load, since pages visited before stay in the page, hidden.
  await page.goto("/spaces");
  await expect(page.getByRole("link", { name: "Research" })).toBeHidden();
  await page.getByText("Archived (1)").click();
  await page.getByRole("link", { name: "Research" }).click();
  await page.getByRole("button", { name: "Restore Research" }).click();
  await expect(page.locator("summary", { hasText: "Rename or archive" })).toBeVisible();
  await expect(page.getByText("This subject is archived")).toBeHidden();

  await page.goto("/spaces");
  await expect(page.getByRole("link", { name: "Research" })).toBeVisible();
});

test("Cancel waits while a new subject is saved", async ({ home: page }) => {
  await page.goto("/spaces");
  await page.getByRole("button", { name: "Add a subject" }).click();
  await page.getByLabel("Name of the new subject").fill("Slow save");
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/spaces", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Add a subject" }).click();
  const cancel = page.getByRole("button", { name: "Cancel" });
  await expect(page.getByRole("button", { name: "Adding..." })).toBeVisible();
  await expect(cancel).toBeDisabled();
  release();
  await expect(page.getByRole("link", { name: "Slow save" })).toBeVisible();
  await expect(cancel).toBeEnabled();
});

test("a subject's name suggests formats, which open with the subject picked", async ({
  home: page,
}) => {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Physics" }).click();
  await expect(page.getByRole("heading", { name: "Formats for this subject" })).toBeVisible();
  await page.getByRole("link", { name: "Calculations", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Calculations" })).toBeVisible();
  await expect(page.getByLabel("Subject (optional)").locator("option:checked")).toHaveText(
    "Sample Physics",
  );

  // A draft started for another subject keeps that subject.
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.getByLabel("What do you need made?").fill("Solve problems 1 to 5");
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Physics" }).click();
  const link = page.getByRole("link", { name: "Calculations", exact: true });
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await link.click();
  await expect(page.getByLabel("What do you need made?")).toHaveValue("Solve problems 1 to 5");
  await expect(page.getByLabel("Subject (optional)").locator("option:checked")).toHaveText(
    "Sample Biology",
  );

  // No word in this name is a hint.
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Formats for this subject" })).toBeHidden();
});

test("a task can be added, finished and deleted", async ({ home: page }) => {
  await openFromMenu(page, "Tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  // A role name skips the hidden languages; a label match would read them too.
  await page.getByRole("textbox", { name: "Task", exact: true }).fill("Finish the worksheet");
  await page.getByLabel("Due date (optional)").fill("2020-01-15");
  await page.getByLabel("Subject (optional)").selectOption("Sample Physics");
  // On a laptop, the button that opened the form is still there.
  await page.locator("form").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Finish the worksheet")).toBeVisible();
  await expect(page.getByText(/^Overdue: /)).toBeVisible();

  // The chips narrow the list.
  await page.getByRole("button", { name: "Next 7 days" }).click();
  await expect(page.getByText("No tasks here.")).toBeVisible();
  await page.getByRole("button", { name: "Overdue", exact: true }).click();
  await expect(page.getByText("Finish the worksheet")).toBeVisible();

  // The whole row ticks it, not only the box.
  await page.getByText("Finish the worksheet").click();
  await expect(page.getByText("Everything is done.")).toBeVisible();
  await page.getByText("Done (1)").click();
  const tick = page.getByRole("checkbox", { name: /^Finish the worksheet/ });
  await expect(tick).toBeChecked();
  await tick.uncheck();
  await expect(page.getByText("Everything is done.")).toBeHidden();
  // The status is in the form that edits it.
  await page.getByRole("button", { name: "Edit Finish the worksheet" }).click();
  await page.getByLabel("Status").selectOption("Done");
  await page.locator("form").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Everything is done.")).toBeVisible();
  await page.getByText("Done (1)").click();

  await page.getByRole("button", { name: "Edit Finish the worksheet" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page.getByText("Wala kay buluhaton karon")).toBeVisible();
});

test("class times typed on a subject show on Home with what is due today", async ({
  home: page,
}) => {
  await menu(page, "Subjects").click();
  // Home lists the subjects too, so wait for the Subjects page before picking one.
  await expect(page).toHaveURL("/spaces");
  await page.getByRole("link", { name: "Sample Physics" }).click();
  // "Daily", so the class is on Home whatever day the test runs.
  await page.locator("summary", { hasText: "Class times" }).click();
  await page.getByRole("textbox", { name: "Days" }).fill("Daily");
  await expect(page.getByText("Read as Sun, Mon, Tue, Wed, Thu, Fri, Sat")).toBeVisible();
  await page.getByRole("textbox", { name: "Time" }).fill("7:00-8:00 AM");
  await page.getByRole("textbox", { name: "Room" }).fill("Lab 1");
  await page.getByRole("button", { name: "Save class times" }).click();
  await expect(page.getByText("Class times saved.")).toBeVisible();

  await openFromMenu(page, "Tasks");
  // The subject page has its own Add task button, so wait for the Tasks page.
  await expect(page).toHaveURL("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("textbox", { name: "Task", exact: true }).fill("Bring the lab gown");
  // Today on this device, as the app reads it.
  const today = await page.evaluate(() => {
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  });
  await page.getByLabel("Due date (optional)").fill(today);
  await page.locator("form").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Bring the lab gown")).toBeVisible();

  await menu(page, "Home").click();
  const todayPart = page.getByRole("region", { name: "Today" });
  await expect(todayPart.getByRole("link", { name: "Sample Physics" })).toBeVisible();
  await expect(todayPart.getByText("7:00-8:00 AM")).toBeVisible();
  await expect(todayPart.getByText("Lab 1")).toBeVisible();
  // What is due next has its own card, which leads to the tasks.
  const duePart = page.getByRole("region", { name: "Due today" });
  await expect(duePart.getByText("Bring the lab gown")).toBeVisible();
  await duePart.getByRole("link").click();
  await expect(page).toHaveURL("/tasks");
});

test("the week strip shows the classes of the day that is picked", async ({ home: page }) => {
  for (const [subject, days, time] of [
    ["Sample Biology", "MTh", "7:30-9:00 AM"],
    ["Sample Physics", "ThF", "1:00-2:30 PM"],
  ]) {
    await page.goto("/spaces");
    await page.getByRole("link", { name: subject, exact: true }).click();
    await page.locator("summary", { hasText: "Class times" }).click();
    await page.getByRole("textbox", { name: "Days" }).fill(days);
    await page.getByRole("textbox", { name: "Time" }).fill(time);
    await page.getByRole("button", { name: "Save class times" }).click();
    await expect(page.getByText("Class times saved.")).toBeVisible();
  }

  // A Thursday at 10 AM, in a week that ends in another month and year.
  await page.clock.setFixedTime(new Date(2026, 11, 31, 10));
  await page.goto("/");
  const strip = page.getByRole("group", { name: "Days of this week" });
  const day = (name: string) => strip.getByRole("button", { name, exact: true });
  const classes = page.getByRole("region").filter({ has: strip }).getByRole("listitem");
  await expect(strip.getByRole("button")).toHaveCount(7);
  await expect(strip.getByRole("button").first()).toHaveAccessibleName("Mon, Dec 28, 1 class");
  await expect(strip.getByRole("button").last()).toHaveAccessibleName("Sun, Jan 3, no classes");
  for (const button of await strip.getByRole("button").all()) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  const today = day("Thu, Dec 31, 2 classes");
  await expect(today).toHaveAttribute("aria-current", "date");
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await expect(classes).toHaveCount(2);
  await expect(classes.first().getByText("Ended")).toBeVisible();
  await expect(page.getByText("2 classes today, no tasks due.")).toBeVisible();

  // By keyboard. Another day's classes are not over, and the day is read out.
  await day("Fri, Jan 1, 1 class").press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "Fri, Jan 1" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Fri, Jan 1, 1 class" })).toBeAttached();
  await expect(classes).toHaveCount(1);
  await expect(classes.getByText("Sample Physics")).toBeVisible();
  await day("Mon, Dec 28, 1 class").click();
  await expect(classes.getByText("Sample Biology")).toBeVisible();
  await expect(classes.getByText("Ended")).toBeHidden();
  await expect(today).toHaveAttribute("aria-pressed", "false");
  await expect(today).toHaveAttribute("aria-current", "date");
  await day("Sun, Jan 3, no classes").click();
  await expect(page.getByText("No classes on this day.")).toBeVisible();

  // Leaving and coming back shows today again.
  await openFromMenu(page, "Tasks");
  await expect(page).toHaveURL("/tasks");
  await menu(page, "Home").click();
  await expect(today).toHaveAttribute("aria-pressed", "true");

  // Left open past midnight, it moves on to the new day.
  await page.clock.setFixedTime(new Date(2027, 0, 1, 0, 1));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(day("Fri, Jan 1, 1 class")).toHaveAttribute("aria-current", "date");
  await expect(day("Fri, Jan 1, 1 class")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1 class today, no tasks due.")).toBeVisible();
});

test("with no subjects, Home's Add a subject opens the name box", async ({ home: page }) => {
  for (const name of ["Sample Biology", "Sample Physics"]) {
    await page.goto("/spaces");
    await page.getByRole("link", { name, exact: true }).click();
    await page.locator("summary", { hasText: "Rename or archive" }).click();
    await page.getByRole("button", { name: `Archive ${name}` }).click();
    await expect(page.getByRole("button", { name: `Restore ${name}` })).toBeVisible();
  }
  await page.goto("/");
  await page.getByRole("link", { name: "Add a subject" }).click();
  const box = page.getByLabel("Name of the new subject");
  await expect(box).toBeFocused();
  await expect(page).toHaveURL("/spaces");
  // Only that link opens it, not coming back to the page or loading it again.
  await openFromMenu(page, "Tasks");
  await expect(page).toHaveURL("/tasks");
  await page.goBack();
  await expect(page.getByRole("button", { name: "Add a subject" })).toBeVisible();
  await expect(box).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Add a subject" })).toBeVisible();
  await expect(box).toHaveCount(0);
});

test("a new look is saved to the account", async ({ home: page }) => {
  await openSettings(page);
  await page.getByRole("link", { name: /^Look/ }).click();
  const look = page.locator("html");
  await expect(look).toHaveAttribute("data-theme", "pink");

  const saved = () =>
    page.waitForResponse((response) => response.request().method() === "POST" && response.ok());
  await Promise.all([saved(), page.getByText("Green", { exact: true }).click()]);
  await Promise.all([saved(), page.getByText("Dark", { exact: true }).click()]);
  await expect(look).toHaveAttribute("data-theme", "green");
  await expect(look).toHaveClass(/\bdark\b/);

  // As on another device, which does not have the look yet.
  await page.context().clearCookies({ name: "andam-look" });
  await page.reload();
  await expect(look).toHaveAttribute("data-theme", "green");
  await expect(look).toHaveClass(/\bdark\b/);

  // The menu says what is picked now.
  await page.getByRole("main").getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("link", { name: /^Look Green ?, dark$/i })).toBeVisible();
});

test("a second language in AI answers is saved, and the Settings menu names it", async ({
  home: page,
}) => {
  await openSettings(page);
  await page.getByRole("link", { name: "Language English, no mix in AI answers" }).click();
  const mix = page.getByRole("combobox", { name: "Mix in a second language" });
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.ok(),
  );
  await mix.selectOption("English with Tagalog");
  await saved;
  await page.reload();
  await expect(mix).toHaveValue("tl");
  await page.getByRole("main").getByRole("link", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Language English, with Tagalog in AI answers" }),
  ).toBeVisible();
});

test("an old link to the saved details leads to My details", async ({ home: page }) => {
  await page.goto("/settings#saved-details");
  await expect(page).toHaveURL("/settings/details");
  await expect(page.getByRole("heading", { level: 1, name: "My details" })).toBeVisible();
});

test("the Bisaya touches can be turned off, on the account", async ({ home: page }) => {
  await openSettings(page);
  await page.getByRole("link", { name: /^Language/ }).click();
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-touches", "on");

  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/settings/language" &&
      response.ok(),
  );
  await page.getByRole("checkbox", { name: "Bisaya touches" }).uncheck();
  await saved;
  await expect(root).toHaveAttribute("data-touches", "off");

  await menu(page, "Home").click();
  await expect(page.getByRole("heading", { level: 1, name: `Hi, ${FIRST_NAME}!` })).toBeVisible();
  await expect(page.getByText("Ready?", { exact: true })).toBeVisible();

  // As on another device, which still has them on.
  await page.context().clearCookies({ name: "andam-touches" });
  await page.reload();
  await expect(root).toHaveAttribute("data-touches", "off");
  await expect(page.getByRole("heading", { level: 1, name: `Hi, ${FIRST_NAME}!` })).toBeVisible();
});

test("the tabs lead to Formats, and a format opens from there", async ({ home: page }) => {
  const tabs = ["Home", "Subjects", "Formats", "Study"];
  // The side menu from 768 px also has what a phone keeps under More, and Settings.
  const more = ["Tasks", "Saved work", "Settings"];
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(isWide(page) ? [...tabs, ...more] : tabs, {
    useInnerText: true,
  });

  await menu(page, "Formats").click();
  await expect(page.getByRole("heading", { level: 1, name: "Formats" })).toBeVisible();
  await page.getByRole("link", { name: /^Lab worksheet/ }).click();
  await expect(page).toHaveURL(/\/fill\//);
  await expect(page.getByLabel("What do you need made?")).toBeVisible();
  await expect(menu(page, "Formats")).toHaveAttribute("aria-current", "true");
});

test("empty screens lead to the formats that fill them", async ({ home: page }) => {
  await page.getByRole("link", { name: "Pick a format to start" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Formats" })).toBeVisible();

  await page.goto("/items");
  await page.getByRole("link", { name: "Pick a format" }).click();
  await expect(page).toHaveURL("/formats");
  await expect(page.getByRole("link", { name: /^Lab worksheet/ })).toBeVisible();
});

test("Home leads to a subject, and to all of them", async ({ home: page }) => {
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "See all" }).first().click();
  await expect(page).toHaveURL("/spaces");
});

test("a format can be edited, and reset to the starting format", async ({ home: page }) => {
  await openFormat(page, /^Simple notes/);
  await page.getByRole("link", { name: "Edit this format" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Edit format" })).toBeVisible();
  // App text is sent in every language, so labels are matched by part, not exactly.
  const name = page.getByLabel("Name");
  const starterName = await name.inputValue();
  await name.fill("My notes");
  await page.getByRole("button", { name: "Save format" }).click();
  await expect(page.getByText("Saved. Prompts use it from now on.")).toBeVisible();
  await expect(page.getByText("Not the same as the starting format.")).toBeVisible();

  // A fresh load, since pages visited before stay in the page, hidden.
  await page.goto("/formats");
  await formatCard(page, /^My notes/).click();
  await expect(page.getByRole("heading", { level: 1, name: "My notes" })).toBeVisible();
  await page.getByRole("link", { name: "Edit this format" }).click();
  await page.getByRole("button", { name: "Reset to the original" }).click();
  await page.getByRole("button", { name: "Yes, reset it" }).click();
  await expect(page.getByText("Reset. This is the starting format again.")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue(starterName);
  await expect(page.getByText("Not the same as the starting format.")).toBeHidden();
});

test("she can make a format from the empty start, change it and delete it", async ({ home: page }) => {
  await page.goto("/formats");
  await page.getByRole("link", { name: "Make your own format" }).click();
  await page.getByRole("link", { name: /^Start with an empty format/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "New format" })).toBeVisible();
  const name = page.getByRole("textbox", { name: "Name of this format" });
  const heading = page.getByRole("textbox", { name: "Heading on your paper" });

  await expect(name).toHaveValue("");

  await name.fill("Book report");
  await heading.fill("Summary");
  await page.getByRole("textbox", { name: "What should the AI write here?" }).fill("Retell the story.");
  await page.getByRole("button", { name: "Add an empty part" }).click();
  await heading.nth(1).fill("Summary");
  await page.getByRole("radio", { name: "I add my own photos later" }).nth(1).check();
  // The big box asks for something else once she fills the part.
  await page.getByRole("textbox", { name: "What goes here?" }).fill("A photo of the book.");
  await page.getByRole("button", { name: "Move up: part 2" }).click();

  // Two parts cannot have one heading. It says so at the part, before the check.
  await page.getByRole("button", { name: "See how it will look" }).click();
  await expect(page.getByText("Give each part its own heading.")).toBeVisible();
  await expect(heading.nth(1)).toBeFocused();
  await heading.first().fill("Cover photo");

  // A ready part comes whole, and each one can be added once.
  await page.getByRole("button", { name: "Conclusion" }).click();
  await expect(heading.nth(2)).toHaveValue("Conclusion");
  await expect(page.getByRole("button", { name: "Conclusion" })).toHaveCount(0);
  const details = page.getByRole("checkbox", { name: "Put my name and class details on top" });
  await details.check();
  await expect(page.getByText("Filled from My details: Name of Student,")).toBeVisible();
  const reminder = page.getByRole("button", { name: "Use simple English" });
  await reminder.click();
  await expect(reminder).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: "Extra reminders for the AI" })).toHaveValue("Use simple English");

  // The check shows the paper. Change leads back to the part, with everything still there.
  await page.getByRole("button", { name: "See how it will look" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Check your format" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^1\. Header/ })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^2\. Cover photo/ })).toContainText("Your own photos go here.");
  await expect(page.getByRole("heading", { name: "Extra reminders: 1" })).toBeVisible();
  await page.getByRole("button", { name: "Change: Conclusion" }).click();
  await expect(page.getByRole("heading", { name: "Part 4" })).toBeFocused();
  await heading.nth(2).fill("My verdict");
  await page.getByRole("button", { name: "See how it will look" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: /^4\. My verdict/ })).toBeVisible();
  await page.getByRole("button", { name: "Save and use it" }).click();

  await expect(page).toHaveURL(/\/fill\//);
  await expect(page.getByRole("heading", { level: 1, name: "Book report" })).toBeVisible();
  await page.getByRole("link", { name: "Edit this format" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Edit your format" })).toBeVisible();
  await expect(heading.first()).toHaveValue("Cover photo");
  await expect(details).toBeChecked();
  await details.uncheck();
  await name.fill("Book review");
  await page.getByRole("button", { name: "Save format" }).click();
  await expect(page.getByText("Saved. Prompts use it from now on.")).toBeVisible();
  await expect(details).not.toBeChecked();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page).toHaveURL("/formats");
  await expect(page.getByRole("heading", { level: 2, name: "Your own formats" })).toBeHidden();
  await expect(page.getByRole("link", { name: /^Book review/ })).toBeHidden();

  // The saved draft is gone, so the next new format starts empty.
  await page.goto("/formats/new/empty");
  await expect(name).toHaveValue("");
});

test("she can make a format from an example, and the example stays as it was", async ({ home: page }) => {
  await page.goto("/formats");
  await page.getByRole("link", { name: "Make your own format" }).click();
  await page.getByRole("link", { name: /^Copy an example/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Copy an example" })).toBeVisible();
  await page.getByRole("link", { name: /^Simple notes/ }).click();
  const name = page.getByRole("textbox", { name: "Name of this format" });
  await expect(name).toHaveValue("Simple notes (my copy)");
  await name.fill("Notes for Friday");
  await page.reload();
  await expect(name).toHaveValue("Notes for Friday");
  await page.getByRole("button", { name: "See how it will look" }).click();
  await page.getByRole("button", { name: "Save and use it" }).click();
  await expect(page).toHaveURL(/\/fill\//);
  await expect(page.getByRole("heading", { level: 1, name: "Notes for Friday" })).toBeVisible();

  await page.goto("/formats");
  await expect(formatCard(page, /^Notes for Friday/)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Simple notes/ })).toBeVisible();
});

test("a new format stays on the device until it is saved, or she signs out", async ({ home: page }) => {
  const name = page.getByRole("textbox", { name: "Name of this format" });
  const heading = page.getByRole("textbox", { name: "Heading on your paper" });
  await page.goto("/formats/new/empty");
  await name.fill("My private format");
  await page.getByRole("button", { name: "Steps" }).click();
  await page.reload();
  await expect(name).toHaveValue("My private format");
  await expect(heading).toHaveValue("Steps");

  // The check is not lost work either: a reload there opens the form with the draft.
  await page.getByRole("button", { name: "See how it will look" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Check your format" })).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue("My private format");

  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Yes, start over" }).click();
  await expect(name).toHaveValue("");
  await expect(heading).toHaveValue("");

  await name.fill("My private format");
  await openSettings(page);
  await signOut(page);
  await expect(page).toHaveURL("/sign-in");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("My private format");
});

test("a copy keeps its own header after a reload, and starts over with nothing half removed", async ({
  home: page,
}) => {
  await page.goto("/formats/new/copy");
  await page.getByRole("link", { name: /^Lab worksheet/ }).click();
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue(/\(my copy\)$/);
  const details = page.getByRole("checkbox", { name: "Put my name and class details on top" });
  const filled = page.getByText(/^Filled from My details:/);
  const labels = await filled.first().innerText();
  await details.uncheck();
  await expect(filled.filter({ hasText: labels })).toHaveCount(0);
  await page.reload();
  await expect(details).not.toBeChecked();
  await details.check();
  await expect(filled.first()).toHaveText(labels);

  // One tap on Remove only asks. After "Start over" it must ask again.
  await page.getByRole("button", { name: "Remove part 2", exact: true }).click();
  await expect(page.getByRole("button", { name: "Yes, remove part 2" })).toBeVisible();
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Yes, start over" }).click();
  await expect(page.getByRole("button", { name: "Yes, start over" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove part 2", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Yes, remove part/ })).toHaveCount(0);

  // Only spaces is no heading. It says so at the part, before the check.
  const heading = page.getByRole("textbox", { name: "Heading on your paper" }).first();
  await heading.fill("  ");
  await page.getByRole("button", { name: "See how it will look" }).click();
  await expect(page.getByText("Type a heading for each part.")).toBeVisible();
  await expect(heading).toBeFocused();
  await heading.fill("Body");
  await expect(page.getByText("Type a heading for each part.")).toHaveCount(0);
});

test("research and field study formats are grouped on Formats", async ({ home: page }) => {
  await menu(page, "Formats").click();
  await expect(page.getByRole("heading", { level: 2, name: "Research and field study" })).toBeVisible();
  const names = ["Research outline", "Consent and permission letter", "Observation log", "Reflection journal"];
  for (const name of names) {
    await expect(page.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  await page.getByRole("link", { name: /^Observation log/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Observation log" })).toBeVisible();
});

test("Formats can show one group, picked by keyboard", async ({ home: page }) => {
  await page.goto("/formats");
  const groups = page.getByRole("group", { name: "Show" });
  const all = groups.getByRole("button", { name: "All" });
  const writing = groups.getByRole("button", { name: "Writing" });
  const headings = page.getByRole("main").getByRole("heading", { level: 2 });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  // A button for each group on the page, and none for a group this person does not have.
  await expect(headings).toHaveText(
    (await groups.getByRole("button").allInnerTexts()).slice(1),
    { useInnerText: true },
  );

  await writing.press("Enter");
  await expect(writing).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");
  await expect(headings).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Letter/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Reviewer/ })).toHaveCount(0);

  await all.press("Space");
  await expect(page.getByRole("link", { name: /^Reviewer/ })).toBeVisible();

  // Coming back to the page shows every group again.
  await writing.click();
  await expect(headings).toHaveCount(1);
  await openFromMenu(page, "Tasks");
  await expect(page).toHaveURL("/tasks");
  await menu(page, "Formats").click();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /^Reviewer/ })).toBeVisible();
});

test("a subject's color can be picked and is kept", async ({ home: page }) => {
  await menu(page, "Subjects").click();
  await page.getByRole("button", { name: "Add a subject" }).click();
  await page.getByLabel("Name of the new subject").fill("Color test");
  await page.getByRole("button", { name: "Add a subject" }).click();
  await page.getByRole("link", { name: "Color test" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Color test" })).toBeVisible();

  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.ok(),
  );
  await page.locator("summary", { hasText: "Color" }).click();
  await page.locator("label", { hasText: "Teal" }).click();
  await expect(page.getByLabel("Teal")).toBeChecked();
  await saved;
  await page.reload();
  // The closed card says the color.
  await page.locator("summary", { hasText: "Teal" }).click();
  await expect(page.getByLabel("Teal")).toBeChecked();
});

async function studyLoadPdf(lines: string[]) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  lines.forEach((line, i) => page.drawText(line, { x: 30, y: 740 - i * 18, size: 10, font }));
  return Buffer.from(await doc.save());
}

test("a study load PDF sets up subjects after a check", async ({ home: page }) => {
  await page.goto("/spaces/study-load");
  const file = page.getByLabel("Study load (PDF or photos)");
  // The box turns on once the page's script runs, so the pick is not lost.
  await expect(file).toBeEnabled();

  // An empty page, like a scan of the back, says how to take a better photo.
  await file.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: await studyLoadPdf([]) });
  // The first read also loads the PDF reader and the photo reader, which can take a while.
  await expect(page.getByText("No text could be read")).toBeVisible({ timeout: 25_000 });

  await file.setInputFiles({
    name: "study-load.pdf",
    mimeType: "application/pdf",
    buffer: await studyLoadPdf([
      "Subject Code Description Units Days Time Room",
      "IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301",
      "GE 101 Understanding the Self 3 TTh 10:30-12:00 PM RM 204",
    ]),
  });
  await expect(page.getByRole("button", { name: "Set up 2 subjects" })).toBeVisible();
  await page.getByLabel("Set up this subject").nth(1).uncheck();
  await page.getByRole("button", { name: "Set up 1 subject" }).click();
  await expect(page.getByText("1 subject is set up.")).toBeVisible();

  // A fresh load, since pages visited before stay in the page, hidden.
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Signal Routing", exact: true }).click();
  await expect(page.getByText("MW 7:30-9:00 AM, NGE 301")).toBeVisible();
});

test("a study load PDF is read in a browser without the newer Iterator", async ({ home: page }) => {
  // As in Chrome before 122 and Safari before 18.4.
  await page.addInitScript(() => {
    const helpers = ["map", "filter", "take", "drop", "flatMap", "reduce", "toArray", "forEach", "some", "every", "find"];
    for (const name of helpers) Reflect.deleteProperty(Iterator.prototype, name);
    Reflect.deleteProperty(globalThis, "Iterator");
  });
  await page.goto("/spaces/study-load");
  expect(await page.evaluate(() => "Iterator" in globalThis)).toBe(false);
  const file = page.getByLabel("Study load (PDF or photos)");
  await expect(file).toBeEnabled();
  await file.setInputFiles({
    name: "study-load.pdf",
    mimeType: "application/pdf",
    buffer: await studyLoadPdf(["IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301"]),
  });
  await expect(page.getByRole("button", { name: "Set up 1 subject" })).toBeVisible({ timeout: 20_000 });
});

test("a PDF reader that does not download is not blamed on the file", async ({ home: page }) => {
  await page.goto("/spaces/study-load");
  const file = page.getByLabel("Study load (PDF or photos)");
  await expect(file).toBeEnabled();
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await file.setInputFiles({
    name: "study-load.pdf",
    mimeType: "application/pdf",
    buffer: await studyLoadPdf(["IT 316 Signal Routing 3 MW 7:30-9:00 AM NGE 301"]),
  });
  await expect(page.getByText("The reader did not load")).toBeVisible({ timeout: 20_000 });
});

test("Use a format on a subject's page opens any format with that subject picked", async ({
  home: page,
}) => {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.getByRole("link", { name: "Use a format" }).click();
  await expect(page.getByText("Pick a format for Sample Biology.")).toBeVisible();
  await formatCard(page, /^Letter/).click();
  await expect(page.getByLabel("Subject (optional)").locator("option:checked")).toHaveText(
    "Sample Biology",
  );
});

test("Add class times on Home opens the form for them", async ({ home: page }) => {
  await expect(page.getByText("No class times yet. Add them to:")).toBeVisible();
  await page.getByRole("region", { name: "Today" }).getByRole("link", { name: "Add class times to Sample Biology" }).click();
  const days = page.getByRole("textbox", { name: "Days" });
  await expect(days).toBeFocused();
  await expect(days).toBeInViewport();
  // Off the address, so a reload leaves the card closed.
  await expect(page).toHaveURL(/\/spaces\/[^#]+$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
  await expect(days).toBeHidden();
});

test("signing out asks once when a draft is not saved", async ({ home: page }) => {
  await openFormat(page, /^Letter/);
  await page.getByLabel("What do you need made?").fill("A letter to the dean");
  await openSettings(page);
  const out = page.getByRole("button", { name: "Sign out", exact: true });
  await out.click();
  await expect(page.getByText("You have text here that is not saved.")).toBeVisible();
  await page.getByRole("button", { name: "Stay signed in" }).click();
  await expect(page.getByText("You have text here that is not saved.")).toBeHidden();
  await out.click();
  await page.getByRole("button", { name: "Yes, sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
});

test("a format says what it is for, what to have ready and an example task", async ({
  home: page,
}) => {
  await page.goto("/formats");
  await expect(formatCard(page, /^Lab worksheet/)).toContainText("A lab activity, answered part by part");
  await formatCard(page, /^Lab worksheet/).click();
  await expect(page.getByText("Have ready: A photo of the worksheet and of your results")).toBeVisible();
  const task = page.getByLabel("What do you need made?");
  await expect(task).toHaveAttribute("placeholder", /^Example: Answer Activity 4/);
  // The example is only shown. Nothing is typed for the user.
  await expect(task).toHaveValue("");

  // A copy is the user's own format, so what to have ready comes from its parts.
  await page.goto("/formats/new/copy");
  await page.getByRole("link", { name: /^Lab worksheet/ }).click();
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue(/copy/);
  await page.getByRole("button", { name: "See how it will look" }).click();
  await page.getByRole("button", { name: "Save and use it" }).click();
  await expect(page.getByText("Have ready: a photo or file with your own results, for Data tables.")).toBeVisible();
  await expect(page.getByText("Have ready: your own pictures or files, for Figures, Documentation.")).toBeVisible();
  await expect(page.getByLabel("What do you need made?")).toHaveAttribute("placeholder", /^Example: Make Activity 4/);
});

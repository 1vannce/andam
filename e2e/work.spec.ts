import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import {
  copyPrompt,
  downloadAs,
  expect,
  menu,
  openFormat,
  openSettings,
  signIn,
  test,
} from "./fixtures";

async function saveAnswer(page: Page, title: string, answer: string) {
  await openFormat(page, /^Lab worksheet/);
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.getByLabel("What do you need made?").fill("Osmosis in potato strips");
  await copyPrompt(page);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("The answer").fill(answer);
  // The lab worksheet's data tables are the user's own results: Save waits for a check.
  const save = page.getByRole("button", { name: "Save", exact: true });
  const checked = page.getByLabel(/^I checked Data tables/);
  await save.click();
  // The browser stops the form and moves to the box that is missing.
  await expect(checked).toBeFocused();
  await checked.check();
  // The check is for one answer: changing it asks again.
  await page.getByLabel("The answer").fill(`${answer}\n`);
  await expect(checked).not.toBeChecked();
  await page.getByLabel("The answer").fill(answer);
  await checked.check();
  await save.click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

test("a template becomes a prompt, and the answer is saved and downloaded", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await test.step("an empty task is not copied", async () => {
    await openFormat(page, /^Lab worksheet/);
    await page.getByRole("button", { name: "Check and send" }).click();
    await expect(page.getByText("Type what you need made first.")).toBeVisible();
  });

  await saveAnswer(
    page,
    "Activity 4: Osmosis",
    "# Results\n\n| Trial | Mass |\n|---|---|\n| 1 | [BLANK: mass] |\n\nThe strips changed.",
  );

  await test.step("the prompt has the task, the Space and the blanks", async () => {
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    // The Windows clipboard changes the line endings.
    const prompt = copied.replaceAll("\r\n", "\n");
    expect(prompt).toContain("For: Sample Biology\nOsmosis in potato strips");
    expect(prompt).toContain("Data tables (COPY EXACTLY, my own results go here)");
    expect(prompt).toContain("Never make up readings");
    expect(prompt).toContain("Write every formula, value with a unit and chemical formula in LaTeX");
  });

  await test.step("the saved work keeps its layout and its blanks", async () => {
    await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "[BLANK: mass]" })).toBeVisible();
    await expect(page.getByText("The strips changed.")).toBeVisible();
  });

  await test.step("its card says which format made it", async () => {
    const saved = page.url();
    await page.goto("/items");
    await expect(page.getByRole("link", { name: /Activity 4/ })).toContainText("Lab worksheet");
    await page.goto(saved);
  });

  // Counts the phone's buzzes.
  await page.evaluate(() => {
    const buzzes: number[] = [];
    Object.assign(window, { buzzes });
    navigator.vibrate = (length) => buzzes.push(Number(length)) > 0;
  });
  const buzzes = () => page.evaluate(() => (window as unknown as { buzzes: number[] }).buzzes);

  for (const [kind, ending, start, motion] of [
    ["Word", "docx", "PK", "no-preference"],
    ["PDF", "pdf", "%PDF", "reduce"],
  ] as const) {
    await test.step(`it downloads as ${kind}, with reduced motion ${motion}`, async () => {
      await page.emulateMedia({ reducedMotion: motion });
      const waiting = page.waitForEvent("download");
      await downloadAs(page, kind);
      const download = await waiting;
      expect(download.suggestedFilename()).toBe(`Activity 4 Osmosis.${ending}`);
      const file = await readFile(await download.path());
      expect(file.subarray(0, start.length).toString()).toBe(start);
      // The "Andam na!" moment: the stamp drops and the line says what is ready.
      await expect(page.getByRole("status").filter({ hasText: "Andam na!" })).toHaveText(
        `Andam na! Activity 4: Osmosis is ready as a ${kind} file.`,
        { useInnerText: true },
      );
      await expect(page.locator(".finish-stamp")).toBeVisible();
      // One buzz of 20 ms. With reduced motion, no buzz and no movement.
      expect(await buzzes()).toEqual([20]);
      if (motion === "reduce") {
        expect(await page.locator(".finish-stamp").evaluate((stamp) => stamp.getAnimations().length)).toBe(0);
        expect(await page.locator(".finish-sheet").evaluate((sheet) => sheet.getAnimations().length)).toBe(0);
      }
    });
  }
  await page.emulateMedia({ reducedMotion: null });

  await test.step("it can be deleted, after asking once more", async () => {
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    // Deleting goes to the list by itself. Going there first could race the delete.
    await expect(page).toHaveURL("/items");
    await expect(page.getByRole("heading", { level: 1, name: "Saved work" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Activity 4/ })).toHaveCount(0);
  });

  await test.step("signing out does not ask, since nothing is unfinished", async () => {
    await openSettings(page);
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL("/sign-in");
  });
});

test("formulas are drawn on the page and in both files", async ({ home: page }) => {
  await saveAnswer(
    page,
    "Activity 5: Speed",
    [
      "# Results",
      // As code, the way the prompt asks for it, and without.
      "Speed is `$v = \\frac{d}{t}$` and the reaction is $\\ce{2H2 + O2 -> 2H2O}$.",
      "```latex\n$$\na = 9.8\\ \\text{m/s}^2\n$$\n```",
      "Not allowed: $\\color{red}{x}$.",
    ].join("\n\n"),
  );

  await test.step("each formula is a picture named by its LaTeX", async () => {
    await expect(page.getByRole("img", { name: "v = \\frac{d}{t}" })).toBeVisible();
    await expect(page.getByRole("img", { name: "\\ce{2H2 + O2 -> 2H2O}" })).toBeVisible();
    await expect(page.getByRole("img", { name: "a = 9.8\\ \\text{m/s}^2" })).toBeVisible();
    // One MathJax may not draw is shown as typed, never dropped.
    await expect(page.getByText("$\\color{red}{x}$")).toBeVisible();
  });

  await test.step("Word gets each formula as a picture, PDF as shapes", async () => {
    for (const [kind, check] of [
      ["Word", (file: Buffer) => expect(file.toString("latin1")).toMatch(/word\/media\/[^/]+\.svg/)],
      ["PDF", (file: Buffer) => expect(file.subarray(0, 4).toString()).toBe("%PDF")],
    ] as const) {
      const waiting = page.waitForEvent("download");
      await downloadAs(page, kind);
      check(await readFile(await (await waiting).path()));
      await expect(page.getByText("The file was not made.")).toHaveCount(0);
    }
  });
});

test("saved details are typed once and drawn in the work's header", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await test.step("one in Settings, the rest in a subject", async () => {
    await openSettings(page);
    await page.getByRole("link", { name: /^My details/ }).click();
    const program = page.getByRole("textbox", { name: "Program", exact: true });
    await program.fill("Sample Program");
    await page.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
    await expect(program).toHaveValue("Sample Program");

    // What changes per subject is one line in Settings, and filled on the subject's page.
    await expect(
      page.getByText("Teacher, subject code and group are filled on each subject's page."),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Teacher", exact: true })).toHaveCount(0);

    await menu(page, "Subjects").click();
    // Home lists the subjects too, so wait for the Subjects page before picking one.
    await expect(page).toHaveURL("/spaces");
    await page.getByRole("link", { name: "Sample Biology" }).click();
    await page.locator("summary", { hasText: "My details" }).click();
    await page.getByRole("textbox", { name: "Teacher", exact: true }).fill("Sample Teacher");
    // The worksheet's own label for it has no box of its own.
    await expect(page.getByText("Also fills: Name of Instructor")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Name of Instructor", exact: true }),
    ).toHaveCount(0);
    const course = page.getByRole("textbox", { name: "Subject code", exact: true });
    await expect(course).toHaveAttribute("placeholder", "Example: SAMPLE 101");
    await course.fill("Sample Course 101");
    await page.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  });

  await test.step("the fill page says which are still missing", async () => {
    await openFormat(page, /^Lab worksheet/);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    const note = page.getByText(/^Not saved yet:/);
    await expect(note).toContainText("Name of Student");
    await expect(note).not.toContainText("Program");
    await expect(note).not.toContainText("Course");
    await expect(note).not.toContainText("Name of Instructor");
  });

  await saveAnswer(page, "Activity 5", "# Activity 5\n\nThe answer.");

  await test.step("the prompt leaves the header to the app", async () => {
    const prompt = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
      "\r\n",
      "\n",
    );
    expect(prompt).toContain("The app adds these parts itself, from my saved details: Header");
    expect(prompt).toContain("Write these parts, in this order.\n1. Body\n");
  });

  await test.step("the work has the header, with blanks for the rest", async () => {
    await expect(page.getByRole("cell", { name: "Program: Sample Program" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Course: Sample Course 101" })).toBeVisible();
    await expect(page.getByRole("cell", { name: /^Date: [A-Z][a-z]+ \d+, \d{4}$/ })).toBeVisible();
    await expect(
      page.getByRole("cell", { name: "Name of Instructor: Sample Teacher" }),
    ).toBeVisible();
    await expect(
      page.getByRole("cell", { name: "Name of Student: [BLANK: Name of Student]" }),
    ).toBeVisible();
    await expect(page.getByText("The answer.")).toBeVisible();
  });

  await test.step("clearing the one box clears both labels, and the work keeps its own", async () => {
    const work = page.url();
    await page.goto("/spaces");
    await page.getByRole("link", { name: "Sample Biology" }).click();
    await page.locator("summary", { hasText: "My details" }).click();
    const teacher = page.getByRole("textbox", { name: "Teacher", exact: true });
    await expect(teacher).toHaveValue("Sample Teacher");
    await teacher.fill("");
    await page.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

    await openFormat(page, /^Lab worksheet/);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await expect(page.getByText(/^Not saved yet:/)).toContainText("Name of Instructor");
    await page.goto(work);
    await expect(
      page.getByRole("cell", { name: "Name of Instructor: Sample Teacher" }),
    ).toBeVisible();
  });
});

test("one person cannot open another's saved work", async ({
  home: page,
  browser,
  nextStudent,
}) => {
  await saveAnswer(page, "Only mine", "Private text");
  const address = page.url();

  const context = await browser.newContext();
  const otherPage = await context.newPage();
  await signIn(otherPage, (await nextStudent()).email);
  await expect(otherPage.getByRole("button", { name: "Open Andam" })).toBeVisible();
  await otherPage.goto(address);
  await expect(otherPage.getByRole("heading", { name: "This page is not here" })).toBeVisible();
  await expect(otherPage.getByText("Private text")).toHaveCount(0);
  await context.close();
});

test("saved works in a subject are put together in one file", async ({ home: page }) => {
  for (const [title, answer] of [
    ["Part 1", "# Part one\n\nThe first part."],
    ["Part 2", "# Part two\n\nThe second part."],
  ]) {
    await openFormat(page, /^Calculations/);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await page.getByLabel("What do you need made?").fill("Group report");
    await copyPrompt(page);
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("The answer").fill(answer);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }

  // A fresh load, since pages visited before stay in the page, hidden.
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  // The two buttons side by side, or one above the other on a narrow screen, do not touch.
  const together = (await page.getByRole("link", { name: "Download several" }).boundingBox())!;
  const note = (await page.getByRole("link", { name: "Write a note" }).boundingBox())!;
  const gap = Math.max(note.x - together.x - together.width, note.y - together.y - together.height);
  expect(gap).toBeGreaterThanOrEqual(7.5);
  await page.getByRole("link", { name: "Download several" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Download several works" })).toBeVisible();
  // The subject's works are in the file, the oldest first.
  await expect(page.getByText("In your file: 2")).toBeVisible();
  const inFile = page.locator("ol[class] li[data-work]").filter({ visible: true });
  await expect(inFile).toHaveText([/Part 1/, /Part 2/]);

  // Moved by keyboard: the focus stays with the work.
  await page.getByRole("button", { name: "Move Part 2 up" }).press("Enter");
  await expect(inFile).toHaveText([/Part 2/, /Part 1/]);
  await expect(page.getByRole("button", { name: "Move Part 2 down" })).toBeFocused();
  // One taken out can be added again, at the end.
  await page.getByRole("button", { name: "Take out Part 2" }).click();
  await expect(inFile).toHaveText([/Part 1/]);
  await expect(page.getByRole("button", { name: "Take out Part 1" })).toBeFocused();
  await page.getByRole("button", { name: /^Part 2/ }).click();
  await expect(inFile).toHaveText([/Part 1/, /Part 2/]);
  await page.getByLabel("File name").fill("Group report");

  const waiting = page.waitForEvent("download");
  await downloadAs(page, "PDF");
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("Group report.pdf");
  const file = await readFile(await download.path());
  expect(file.subarray(0, 4).toString()).toBe("%PDF");

  // The old address leads there too, and so does Saved work, with nothing picked.
  const space = new URL(page.url()).searchParams.get("space");
  await page.goto(`/spaces/${space}/together`);
  await expect(page).toHaveURL(`/items/download?space=${space}`);
  await page.goto("/items");
  await page.getByRole("link", { name: "Download several" }).click();
  await expect(page.getByText("Pick at least one work to download.")).toBeVisible();
});

test("a saved quiz can be answered on the page and checked", async ({ home: page }) => {
  await openFormat(page, /^Quiz with answer key/);
  await page.getByLabel("What do you need made?").fill("Cells");
  await copyPrompt(page);
  await page.getByLabel("Title").fill("Cells quiz");
  await page
    .getByLabel("The answer")
    .fill(
      "## Test items\n1. Which part makes food?\na) Nucleus\nb) Chloroplast\n2. Cells are alive.\n3. The cell's outer layer.\n\n## Answer key\n1. b\n2. True\n3. Cell membrane",
    );
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cells quiz" })).toBeVisible();

  await page.getByLabel("b) Chloroplast").check();
  await page.getByRole("group", { name: "2. Cells are alive.", exact: true }).getByLabel("True").check();
  await page.getByLabel("The cell's outer layer.").fill("cell wall");
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText("You got 2 of 3.")).toBeVisible();
  await expect(page.getByText("Not quite. The answer is:")).toBeVisible();
  await expect(page.getByRole("group", { name: "3. The cell's outer layer." })).toContainText(
    "Cell membrane",
  );

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByLabel("b) Chloroplast")).not.toBeChecked();
});

test("the Study page lists saved quizzes and flashcards", async ({ home: page }) => {
  await page.goto("/study");
  await expect(page.getByText("Nothing to study yet")).toBeVisible();

  await openFormat(page, /^Quiz with answer key/);
  await page.getByLabel("What do you need made?").fill("Cells");
  await copyPrompt(page);
  await page.getByLabel("Title").fill("Cells quiz");
  await page.getByLabel("The answer").fill("## Test items\n1. Cells are alive.\n\n## Answer key\n1. True");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cells quiz" })).toBeVisible();

  // A fresh load, since pages visited before stay in the page, hidden.
  await page.goto("/formats");
  await page.getByRole("link", { name: /^Open Study/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "No subject" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "To practice" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Cells quiz/ })).toContainText("1 item");
  await page.getByRole("link", { name: /^Cells quiz/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cells quiz" })).toBeVisible();

  await openFormat(page, /^Flashcards/);
  await page.getByLabel("What do you need made?").fill("Parts");
  await copyPrompt(page);
  await page.getByLabel("Title").fill("Cell parts");
  await page
    .getByLabel("The answer")
    .fill("| Front | Back |\n| --- | --- |\n| Nucleus | Control |\n| Wall | Shape |");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cell parts" })).toBeVisible();
  await page.goto("/study");
  await expect(page.getByRole("link", { name: /^Cell parts/ })).toContainText("2 cards");
});

test("what is missing in an answer shows after pasting it and on the saved work", async ({
  home: page,
}) => {
  await openFormat(page, /^Simple notes/);
  await page.getByLabel("What do you need made?").fill("Cells");
  await copyPrompt(page);
  await page.getByLabel("Title").fill("Cell notes");
  const answer = page.getByLabel("The answer");
  await answer.fill("# Cells\n\n## Examples\n\nA leaf.\n\n## Key ideas\n\n[BLANK: my own example]");
  await expect(page.getByText("No heading found for: Explained simply, Quick check.")).toBeVisible();
  await expect(page.getByText("Yours: Examples, Key ideas.")).toBeVisible();
  await expect(page.getByText("1 blank still to fill, such as: my own example.")).toBeVisible();
  await expect(answer).toHaveValue(/^# Cells/);

  // It never stops a save.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cell notes" })).toBeVisible();
  const card = page.locator("details").filter({ hasText: "Check what's missing" });
  await expect(card).toContainText("4 things to look at", { useInnerText: true });
  await card.locator("summary").click();
  await expect(card).toContainText("it can miss things", { useInnerText: true });

  // Once fixed, there is nothing to show.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Text" })
    .fill("# Cells\n\n## Key ideas\n\na\n\n## Explained simply\n\nb\n\n## Examples\n\nc\n\n## Quick check\n\nd");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cell notes" })).toBeVisible();
  await expect(card).toHaveCount(0);
});

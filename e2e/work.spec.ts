import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./fixtures";

async function saveAnswer(page: Page, title: string, answer: string) {
  await page.getByRole("link", { name: /^Lab worksheet/ }).click();
  await page.getByLabel("Space (optional)").selectOption("Sample Biology");
  await page.getByLabel("What is the task?").fill("Osmosis in potato strips");
  await page.getByRole("button", { name: "Copy prompt" }).click();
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
    await page.getByRole("link", { name: /^Lab worksheet/ }).click();
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(page.getByText("Type what the task is first.")).toBeVisible();
    await page.goto("/");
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
  });

  await test.step("the saved work keeps its layout and its blanks", async () => {
    await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "[BLANK: mass]" })).toBeVisible();
    await expect(page.getByText("The strips changed.")).toBeVisible();
  });

  for (const [kind, ending, start] of [
    ["Word", "docx", "PK"],
    ["PDF", "pdf", "%PDF"],
  ]) {
    await test.step(`it downloads as ${kind}`, async () => {
      const waiting = page.waitForEvent("download");
      await page.getByRole("button", { name: `Download ${kind} file` }).click();
      const download = await waiting;
      expect(download.suggestedFilename()).toBe(`Activity 4 Osmosis.${ending}`);
      const file = await readFile(await download.path());
      expect(file.subarray(0, start.length).toString()).toBe(start);
    });
  }

  await test.step("it can be deleted, after asking once more", async () => {
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await page.goto("/items");
    await expect(page.getByRole("heading", { level: 1, name: "Saved work" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Activity 4/ })).toHaveCount(0);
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

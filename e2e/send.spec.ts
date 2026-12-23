import type { Page } from "@playwright/test";
import { expect, openFormat, test } from "./fixtures";

const file = (name: string, buffer: Buffer) => ({ name, mimeType: "application/pdf", buffer });

// Puts one PDF in Sample Biology and opens a format with that subject picked.
async function withFile(page: Page, bytes?: Buffer) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.addPage();
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.getByLabel("Add files").setInputFiles(file("Module 1.pdf", bytes ?? Buffer.from(await doc.save())));
  await expect(page.getByText("1 file added.")).toBeVisible();
  await openFormat(page, /^Simple notes/);
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
}

const task = (page: Page) => page.getByLabel("What is the task?");
const tick = (page: Page) => page.getByRole("checkbox", { name: /Module 1/ });
const copied = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const leftBehind = (page: Page) => page.getByText("Not copied, so attach in your AI chat:");

test("the one PDF copies the prompt, and Copy prompt names the files it leaves", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await withFile(page);

  await test.step("the one PDF needs a task first", async () => {
    await page.evaluate(() => navigator.clipboard.writeText("before"));
    await tick(page).check();
    await page.getByRole("button", { name: "Save as one PDF" }).click();
    await expect(page.getByText("Type what the task is first.")).toBeVisible();
    await expect(task(page)).toBeFocused();
    expect(await copied(page)).toBe("before");
  });

  await test.step("then it saves the PDF and copies the text", async () => {
    await task(page).fill("Summarize the module");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save as one PDF" }).click();
    await download;
    await expect(
      page.getByText("PDF saved and text copied. In your AI chat, attach the PDF, then paste."),
    ).toBeVisible();
    expect(await copied(page)).toContain("Summarize the module");
    expect(await copied(page)).toContain("These files go with this message: Module 1.pdf.");
    await expect(leftBehind(page)).toHaveCount(0);
  });

  await test.step("a changed task takes the message away, since the copy is old", async () => {
    await task(page).fill("Summarize the module in five lines");
    await expect(page.getByText("PDF saved and text copied.")).toHaveCount(0);
  });

  await test.step("Copy prompt names the ticked file", async () => {
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(leftBehind(page)).toHaveText(
      "Not copied, so attach in your AI chat: Module 1.pdf.",
    );
  });

  await test.step("with nothing ticked, there is no such line", async () => {
    await tick(page).uncheck();
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(page.getByText("Andam na! Copied.")).toBeVisible();
    await expect(leftBehind(page)).toHaveCount(0);
    expect(await copied(page)).toContain("I picked no files");
  });

  await test.step("another subject unticks the file and says so", async () => {
    await tick(page).check();
    await page.getByLabel("Subject (optional)").selectOption("");
    await expect(
      page.getByText("Unticked, since the subject changed: Module 1.pdf."),
    ).toBeVisible();
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await expect(tick(page)).not.toBeChecked();
  });
});

test("when copying is blocked, the one PDF leaves the prompt selected", async ({ home: page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("Blocked."));
  });
  await withFile(page);
  await task(page).fill("Summarize the module");
  await tick(page).check();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as one PDF" }).click();
  await download;
  await expect(page.getByText("Saved. Attach the PDF in your AI chat.")).toBeVisible();
  await expect(page.getByText("Your browser blocked copying.")).toBeVisible();
  await expect(page.getByLabel("Your prompt")).toBeFocused();
  await expect(leftBehind(page)).toHaveCount(0);
});

test("with nothing in the PDF, it still says the text was copied", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await withFile(page, Buffer.from("not a PDF"));
  await task(page).fill("Summarize the module");
  await tick(page).check();
  await page.getByRole("button", { name: "Save as one PDF" }).click();
  await expect(page.getByText("No PDF was saved. The text was copied.")).toBeVisible();
});

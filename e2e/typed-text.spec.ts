import type { Page } from "@playwright/test";
import { expect, openFormat, test } from "./fixtures";

// Holds every server action until the test lets it go, as a slow connection would.
async function holdSaves(page: Page) {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/*", async (route) => {
    if (route.request().headers()["next-action"]) await held;
    await route.continue();
  });
  return release;
}

async function writeNote(page: Page, title: string) {
  await page.goto("/items/new");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("textbox", { name: "Note", exact: true }).fill("First line");
}

test("a new note keeps its subject after a reload", async ({ home: page }) => {
  await writeNote(page, "Kept subject");
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.reload();
  await expect(page.getByLabel("Title")).toHaveValue("Kept subject");
  await expect(page.getByLabel("Subject (optional)").locator("option:checked")).toHaveText(
    "Sample Biology",
  );
});

test("changes to saved work survive a reload and a slow save, and Cancel asks", async ({
  home: page,
}) => {
  await writeNote(page, "Draft note");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Draft note" })).toBeVisible();

  const edit = page.getByRole("button", { name: "Edit", exact: true });
  const title = page.getByLabel("Title").filter({ visible: true });

  await test.step("typed and not saved, it is there after a reload", async () => {
    await edit.click();
    await title.fill("Draft note two");
    await page.reload();
    await edit.click();
    await expect(title).toHaveValue("Draft note two");
  });

  await test.step("Cancel asks once more, then drops the changes", async () => {
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Keep editing" }).click();
    await expect(title).toHaveValue("Draft note two");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Yes, discard my changes" }).click();
    await edit.click();
    await expect(title).toHaveValue("Draft note");
  });

  await test.step("text typed during a save stays in the form", async () => {
    await title.fill("Sent title");
    const release = await holdSaves(page);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Saving..." })).toBeDisabled();
    await title.fill("Typed after");
    const saved = page.waitForResponse((response) => response.request().method() === "POST");
    release();
    await (await saved).finished();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();
    await expect(title).toHaveValue("Typed after");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Sent title" })).toBeVisible();
    await edit.click();
    await expect(title).toHaveValue("Typed after");
  });
});

test("an answer typed while another is being saved stays in the box", async ({ home: page }) => {
  await openFormat(page, /^Lab worksheet/);
  await page.getByLabel("What is the task?").fill("Osmosis");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await page.getByLabel("Title").fill("Activity");
  await page.getByLabel("The answer").fill("Sent answer");
  await page.getByLabel(/^I checked Data tables/).check();
  const release = await holdSaves(page);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByLabel("The answer").fill("Typed after");
  release();
  await expect(page.getByRole("heading", { level: 1, name: "Activity" })).toBeVisible();
  await openFormat(page, /^Lab worksheet/);
  await expect(page.getByLabel("The answer")).toHaveValue("Typed after");
});

test("a format changed during its save keeps the newer text", async ({ home: page }) => {
  await openFormat(page, /^Lab worksheet/);
  await page.getByRole("link", { name: "Edit this format" }).click();
  const name = page.getByRole("textbox", { name: "Name of this format" });
  await name.fill("Sent name");
  const release = await holdSaves(page);
  await page.getByRole("button", { name: "Save format" }).click();
  await name.fill("Typed after");
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  release();
  await (await saved).finished();
  await expect(page.getByRole("button", { name: "Save format" })).toBeEnabled();
  await expect(name).toHaveValue("Typed after");
});

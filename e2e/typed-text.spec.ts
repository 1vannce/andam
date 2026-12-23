import type { Page } from "@playwright/test";
import { copyPrompt, expect, openFormat, test } from "./fixtures";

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

// Holds the page's scripts that `match` picks until the test lets them go.
async function holdScripts(page: Page, match: (code: string) => boolean = () => true) {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/_next/static/**/*.js", async (route) => {
    const response = await route.fetch();
    if (match(await response.text())) await held;
    await route.fulfill({ response });
  });
  return release;
}

test("a new note takes no text before the page can keep it", async ({ home: page }) => {
  // A subject's own link to a new note, which a reload by the form itself would lose.
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  const link = page.getByRole("link", { name: "Write a note" });
  const address = (await link.getAttribute("href"))!;
  const release = await holdScripts(page);
  await page.goto(address, { waitUntil: "commit" });
  const title = page.getByLabel("Title");
  const note = page.getByRole("textbox", { name: "Note", exact: true });
  const subject = page.getByLabel("Subject (optional)");
  const save = page.getByRole("button", { name: "Save", exact: true });
  // Shown by the server, with no script yet to hear what is typed or picked.
  await expect(title).not.toBeEditable();
  await expect(note).not.toBeEditable();
  await expect(subject).toBeDisabled();
  await expect(save).toBeDisabled();
  release();
  await title.fill("Early note");
  await note.fill("First line");
  // The one from the address.
  await expect(subject.locator("option:checked")).toHaveText("Sample Biology");
  await subject.selectOption("Sample Physics");
  await save.click();
  await expect(page.getByRole("heading", { level: 1, name: "Early note" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample Physics" })).toBeVisible();
  await expect(page.getByText("First line")).toBeVisible();
});

test("text typed before the editor loads is still there after it", async ({ home: page }) => {
  // The editor's own code, so the page runs with the plain text box.
  const release = await holdScripts(page, (code) => code.includes("cm-placeholder"));
  await page.goto("/items/new");
  const note = page.getByRole("textbox", { name: "Note", exact: true });
  await note.pressSequentially("First");
  release();
  await expect(page.getByRole("button", { name: "Bold", exact: true })).toBeEnabled();
  await expect(note).toBeFocused();
  await page.keyboard.type(" line");
  await expect(note).toHaveText("First line");
  // Other scripts can still be on their way through holdScripts when the test ends.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// Taps the note's box in the very moment the editor is put on the page.
const tapAsEditorOpens = (page: Page) =>
  page.evaluate(() => {
    new MutationObserver((_, observer) => {
      const editor = document.querySelector<HTMLElement>(".cm-content");
      if (!editor) return;
      observer.disconnect();
      // The plain box, if it is still there.
      (editor.closest("form")!.querySelector("textarea") ?? editor).focus();
    }).observe(document.body, { childList: true, subtree: true });
  });

test("a note's box tapped as the editor takes over keeps what is typed", async ({ home: page }) => {
  const note = page.locator(".cm-content").filter({ visible: true });
  const loaded = page.getByRole("button", { name: "Bold", exact: true });

  await tapAsEditorOpens(page);
  await page.getByRole("link", { name: "Write a note" }).click();
  await expect(loaded).toBeEnabled();
  await page.keyboard.type("First line");
  await expect(note).toHaveText("First line");
  await page.getByLabel("Title").fill("Swapped note");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Swapped note" })).toBeVisible();

  // Changing a saved note opens the editor the same way.
  await tapAsEditorOpens(page);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(loaded).toBeEnabled();
  await page.keyboard.type("Again ");
  await expect(note).toContainText("Again ");
});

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
  await page.getByLabel("What do you need made?").fill("Osmosis");
  await copyPrompt(page);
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

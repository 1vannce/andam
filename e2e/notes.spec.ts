import type { Page } from "@playwright/test";
import { expect, openFormat, test } from "./fixtures";

const editor = (page: Page) => page.getByRole("textbox", { name: "Note", exact: true });
const tool = (page: Page, name: string) =>
  page.getByRole("group", { name: "Formatting" }).getByRole("button", { name, exact: true });

// The buttons turn on once the editor has loaded.
const loaded = (page: Page) => expect(tool(page, "Bold")).toBeEnabled();

// Android's Chrome gets each Enter a moment later, so the next keys wait for its new line.
async function enter(page: Page) {
  const lines = editor(page).locator(".cm-line");
  const before = await lines.count();
  await page.keyboard.press("Enter");
  await expect(lines).toHaveCount(before + 1);
}

test("a note is written with the buttons, saved in a subject and used in a prompt", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // A device that can share text and files. The last thing shared is kept to look at.
  await page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: () => true,
      share: async (data: ShareData) => void Object.assign(window, { shared: data }),
    });
  });

  await test.step("it starts from the subject's page, in that subject", async () => {
    await page.goto("/spaces");
    await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
    await page.getByRole("link", { name: "Write a note" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "New note" })).toBeVisible();
    await expect(page.getByLabel("Subject (optional)").locator("option:checked")).toHaveText(
      "Sample Biology",
    );
  });

  await test.step("the buttons add marks, which hide away from the cursor", async () => {
    await loaded(page);
    await page.getByLabel("Title").fill("Cell notes");
    await editor(page).click();
    await page.keyboard.type("Cells");
    await tool(page, "Heading").click();
    await expect(editor(page)).toBeFocused();
    await enter(page);
    await page.keyboard.type("The ");
    await tool(page, "Bold").click();
    await page.keyboard.type("nucleus");
    await expect(editor(page)).toContainText("The **nucleus**");
    await page.keyboard.press("End");
    await page.keyboard.type(" is in control.");
    await enter(page);
    await tool(page, "Checklist").click();
    await page.keyboard.type("read");
    await enter(page);
    await page.keyboard.type("draw");
    await enter(page);
    await enter(page);
    await page.keyboard.type("Speed is ");
    await tool(page, "Formula").click();
    await page.keyboard.type("v = d/t");
    await expect(editor(page)).toContainText("The nucleus is in control.");
    await expect(editor(page)).not.toContainText(/[*#[]/);
    await page.getByRole("checkbox", { name: "Done" }).first().click();
    await expect(page.getByRole("checkbox", { name: "Done" }).first()).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Done" }).last()).not.toBeChecked();
  });

  await test.step("a reload keeps it", async () => {
    await page.reload();
    await loaded(page);
    await expect(page.getByLabel("Title")).toHaveValue("Cell notes");
    await expect(editor(page)).toContainText("The nucleus is in control.");
  });

  await test.step("saved, it is laid out like other saved work", async () => {
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Cell notes" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Cells" })).toBeVisible();
    await expect(page.getByText("nucleus", { exact: true })).toHaveClass(/font-semibold/);
    await expect(page.getByRole("listitem").filter({ hasText: "[x] read" })).toBeVisible();
    await expect(page.getByRole("img", { name: "v = d/t" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Download Word file" })).toBeVisible();
  });

  await test.step("Edit opens the same editor", async () => {
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Edit note" })).toBeVisible();
    await loaded(page);
    await editor(page).click();
    await page.keyboard.press("ControlOrMeta+End");
    await enter(page);
    await page.keyboard.type("Added later.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Cell notes" })).toBeVisible();
    await expect(page.getByText("Added later.")).toBeVisible();
  });

  const text = "# Cells\nThe **nucleus** is in control.\n- [x] read\n- [ ] draw\n\nSpeed is $v = d/t$";
  await test.step("ticked on a format's page, its text goes in the prompt", async () => {
    await openFormat(page, /^Calculations/);
    // Only for its own subject.
    await expect(page.getByLabel("What is the task?")).toBeVisible();
    await expect(page.getByLabel("Cell notes")).toHaveCount(0);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await page.getByLabel("What is the task?").fill("Explain the cell");
    await page.getByLabel("Cell notes").check();
    await page.getByRole("button", { name: "Copy prompt" }).click();
    await expect(page.getByLabel("Your prompt")).toHaveValue(/Start of note: Cell notes/);
    const prompt = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
      "\r\n",
      "\n",
    );
    expect(prompt).toContain(`--- Start of note: Cell notes ---\n${text}`);
    expect(prompt).toContain("Added later.\n--- End of note: Cell notes ---");
  });

  await test.step("Send to AI app takes it with no files", async () => {
    await page.getByRole("button", { name: "Send to AI app" }).click();
    await expect(page.getByText(/^Sent\./)).toBeVisible();
    const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
    expect(shared.text).toContain(text);
    expect(shared.files).toBeUndefined();
  });

  await test.step("unticked, it is out of the prompt", async () => {
    await page.getByLabel("Cell notes").uncheck();
    await expect(page.getByLabel("Your prompt")).not.toHaveValue(/Cell notes/);
    await expect(page.getByRole("button", { name: "Send to AI app" })).toHaveCount(0);
  });
});

test("a note needs no subject, and the buttons move to a phone's keyboard", async ({
  home: page,
}) => {
  await page.getByRole("link", { name: "Write a note" }).click();
  await loaded(page);
  await expect(page.getByLabel("Subject (optional)")).toHaveValue("");
  await editor(page).click();

  // Playwright has no keyboard on the screen, so the visible part of the page is made shorter.
  const setVisible = (height: number | null) =>
    page.evaluate((height) => {
      const seen = window.visualViewport!;
      if (height === null) delete (seen as { height?: number }).height;
      else Object.defineProperty(seen, "height", { value: height, configurable: true });
      seen.dispatchEvent(new Event("resize"));
    }, height);
  const tools = page.getByRole("group", { name: "Formatting" });
  const bottom = async () => {
    const box = (await tools.boundingBox())!;
    return Math.round(box.y + box.height);
  };
  await setVisible(400);
  await expect.poll(bottom).toBe(400);
  await tool(page, "Bold").click();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("Loud");
  await expect.poll(bottom).toBe(400);
  await setVisible(null);
  await expect.poll(bottom).not.toBe(400);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  // The title is required.
  await expect(page.getByLabel("Title")).toBeFocused();
  await page.getByLabel("Title").fill("Loose note");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Loose note" })).toBeVisible();

  // The next new note starts empty, and this one is offered with no subject picked.
  await page.goto("/items/new");
  await loaded(page);
  await expect(page.getByLabel("Title")).toHaveValue("");
  await expect(editor(page)).not.toContainText("Loud");
  await openFormat(page, /^Calculations/);
  await expect(page.getByLabel("Loose note")).toBeVisible();
});

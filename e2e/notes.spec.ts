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
    // Tick boxes to look at, with words for a screen reader.
    const items = page.locator(".paper").getByRole("listitem");
    await expect(items).toHaveText([/^(?!.*Not done).*Done.*read$/, /Not done.*draw$/]);
    await expect(page.locator(".paper")).not.toContainText("[");
    await expect(page.getByRole("img", { name: "v = d/t" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Download", exact: true })).toBeVisible();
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
    await expect(page.getByLabel("What do you need made?")).toBeVisible();
    await expect(page.getByLabel("Cell notes")).toHaveCount(0);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await page.getByLabel("What do you need made?").fill("Explain the cell");
    // Folded until wanted.
    await expect(page.getByLabel("Cell notes")).toBeHidden();
    await page.locator("summary").filter({ hasText: "Your notes" }).click();
    await page.getByLabel("Cell notes").check();
    await page.getByRole("button", { name: "Check and send" }).click();
    await expect(page.getByRole("textbox", { name: "The full text" })).toBeHidden();
    await page.locator("summary", { hasText: "The full text" }).click();
    await expect(page.getByRole("textbox", { name: "The full text" })).toContainText(
      "Start of note: Cell notes",
    );
    await page.getByRole("button", { name: "Copy text only" }).click();
    await expect(page.getByText("Andam na! Copied.")).toBeVisible();
    const prompt = (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
      "\r\n",
      "\n",
    );
    expect(prompt).toContain(`--- Start of note: Cell notes ---\n${text}`);
    expect(prompt).toContain("Added later.\n--- End of note: Cell notes ---");
  });

  await test.step("Share to AI app takes it with no files", async () => {
    await page.getByRole("button", { name: "Share to AI app" }).click();
    await expect(page.getByText("Is the text in the chat?", { exact: true })).toBeVisible();
    const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
    expect(shared.text).toContain(text);
    expect(shared.files).toBeUndefined();
  });

  await test.step("unticked, it is out of the prompt", async () => {
    await page.getByRole("button", { name: "Change Your notes, sent as text" }).click();
    await expect(page.getByLabel("Cell notes")).toBeFocused();
    await page.getByLabel("Cell notes").uncheck();
    await page.getByRole("button", { name: "Check and send" }).click();
    await page.locator("summary", { hasText: "The full text" }).click();
    const text = page.getByRole("textbox", { name: "The full text" });
    await expect(text).toContainText("Explain the cell");
    await expect(text).not.toContainText("Cell notes");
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
  // While the page moves under the keyboard, the buttons are away.
  await page.evaluate(() => {
    const seen = window.visualViewport!;
    Object.defineProperty(seen, "offsetTop", { value: 30, configurable: true });
    seen.dispatchEvent(new Event("scroll"));
  });
  await expect(tools).toBeHidden();
  await expect(tools).toBeVisible();
  await expect.poll(bottom).toBe(430);
  await page.evaluate(() => delete (window.visualViewport as { offsetTop?: number }).offsetTop);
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
  await page.locator("summary").filter({ hasText: "Your notes" }).click();
  await expect(page.getByLabel("Loose note")).toBeVisible();
});

test("on a page that gets shorter with the keyboard, scrolling does not move the buttons", async ({
  home: page,
  isMobile,
}) => {
  test.skip(!isMobile, "a laptop has no keyboard on the screen");
  const meta = page.locator("meta[name=viewport]");
  const bar = page.getByRole("navigation", { name: "Main" });
  await page.getByRole("link", { name: "Write a note" }).click();
  await loaded(page);
  await expect(meta).toHaveCount(1);
  await expect(meta).toHaveAttribute("content", /interactive-widget=resizes-content/);

  // As Android does it there: the window itself is shorter while the keyboard is open.
  const { width, height } = page.viewportSize()!;
  await editor(page).click();
  await page.setViewportSize({ width, height: 420 });
  const tools = page.getByRole("group", { name: "Formatting" });
  await expect(bar).toBeHidden();
  // Measured in each frame of a scroll.
  const places = await page.evaluate(async () => {
    const tools = document.querySelector("[role=group][aria-label=Formatting]")!;
    const seen: number[] = [];
    for (let y = 0; y <= 300; y += 25) {
      window.scrollTo(0, y);
      seen.push(Math.round(tools.getBoundingClientRect().bottom));
      await new Promise(requestAnimationFrame);
      seen.push(Math.round(tools.getBoundingClientRect().bottom));
    }
    return [...new Set(seen)];
  });
  expect(places).toEqual([420]);
  await expect(tools).toBeVisible();

  // Turned on its side and back with the keyboard open.
  const bottom = () =>
    tools.evaluate((tools) => Math.round(tools.getBoundingClientRect().bottom));
  await page.setViewportSize({ width: height, height: 200 });
  await expect.poll(bottom).toBe(200);
  // What is typed there shows between the top and the buttons.
  await editor(page).click();
  for (let line = 0; line < 12; line++) {
    await page.keyboard.type(`Line ${line}`);
    await page.keyboard.press("Enter");
  }
  await page.keyboard.type("Last line");
  const last = editor(page).getByText("Last line");
  await expect.poll(async () => (await last.boundingBox())!.y).toBeGreaterThan(0);
  // The scroll to the last line can still be going. Measured once two readings are the same.
  let seen = NaN;
  await expect(async () => {
    const before = seen;
    seen = (await last.boundingBox())!.y;
    expect(seen).toBe(before);
  }).toPass({ intervals: [100] });
  const box = (await last.boundingBox())!;
  const top = await tools.evaluate((tools) => tools.getBoundingClientRect().top);
  expect(box.y + box.height).toBeLessThanOrEqual(top);
  // Typing on that line does not move it.
  await page.keyboard.type(" and more");
  expect((await editor(page).getByText("Last line and more").boundingBox())!.y).toBeCloseTo(box.y, 0);
  await page.setViewportSize({ width, height: 420 });
  await expect.poll(bottom).toBe(420);
  await expect(bar).toBeHidden();

  // The title's keyboard does not bring the bar back, and closing it does.
  await page.getByLabel("Title").focus();
  await expect(bar).toBeHidden();
  await page.setViewportSize({ width, height });
  await expect(bar).toBeVisible();

  // Other pages keep the browser's own way.
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(meta).toHaveCount(1);
  await expect(meta).not.toHaveAttribute("content", /interactive-widget/);
});

test("a button tapped with nothing to mark leaves nothing behind", async ({ home: page }) => {
  await page.goto("/items/new");
  await loaded(page);
  await page.getByLabel("Title").fill("Tidy note");
  await editor(page).click();
  await page.keyboard.type("Cells");
  await enter(page);
  await tool(page, "Bold").click();
  await expect(editor(page)).toContainText("****");
  await enter(page);
  await expect(editor(page)).not.toContainText("*");
  await page.keyboard.type("Walls ");
  await tool(page, "Bold").click();
  await tool(page, "Italic").click();
  await page.keyboard.press("Home");
  await expect(editor(page)).not.toContainText("*");
  await page.keyboard.press("End");
  await tool(page, "Bold").click();
  await page.keyboard.type("thick");
  await page.keyboard.press("End");
  // Left in the last line, then saved with the cursor still there, as an iPhone can do.
  await enter(page);
  await tool(page, "Formula").click();
  await expect(editor(page)).toContainText("$$");
  await page
    .getByRole("button", { name: "Save", exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole("heading", { level: 1, name: "Tidy note" })).toBeVisible();
  await expect(page.getByText("thick", { exact: true })).toHaveClass(/font-semibold/);
  await expect(page.locator(".paper")).toHaveText(/^Cells\s*Walls thick$/);
  // Nothing of it waits in the next new note.
  await page.goto("/items/new");
  await loaded(page);
  await expect(editor(page)).not.toContainText("Cells");
});

test("a note is written and read in full screen, and Back leaves only that", async ({
  home: page,
}) => {
  const open = page.getByRole("button", { name: "Full screen", exact: true });
  const close = page.getByRole("button", { name: "Exit full screen" });
  const menu = page.getByRole("navigation", { name: "Main" });

  await test.step("writing: only the note is left, with the cursor where it was", async () => {
    await page.getByRole("link", { name: "Write a note" }).click();
    await loaded(page);
    await page.getByLabel("Title").fill("Long note");
    await editor(page).click();
    await page.keyboard.type("Before ");
    await open.click();
    await expect(close).toBeVisible();
    await expect(menu).toBeHidden();
    await expect(page.getByLabel("Title")).toBeHidden();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeHidden();
    await expect(editor(page)).toBeFocused();
    await page.keyboard.type("and after");
    await tool(page, "Heading").click();
  });

  await test.step("Back, Escape and the button each leave it, with the text kept", async () => {
    await page.goBack();
    await expect(open).toBeVisible();
    await expect(page).toHaveURL(/\/items\/new/);
    await expect(menu).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("Long note");
    await expect(editor(page)).toContainText("Before and after");
    await open.click();
    await expect(close).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(open).toBeVisible();
    await open.click();
    // Two quick taps go back once.
    await close.dblclick();
    await expect(page.getByLabel("Title")).toBeVisible();
    await expect(page).toHaveURL(/\/items\/new/);
  });

  await test.step("a refresh, as after a save, does not take the way out away", async () => {
    await page.getByLabel("Title").focus();
    await open.click();
    // The title is out of sight, so the way out has the focus.
    await expect(close).toBeFocused();
    const refreshed = page.waitForResponse((response) => response.url().includes("_rsc="));
    await page.evaluate(() =>
      (window as unknown as { next: { router: { refresh(): void } } }).next.router.refresh(),
    );
    await (await refreshed).finished();
    // Next.js writes the history again once the new page is in.
    await page.waitForTimeout(500);
    await close.click();
    await expect(page.getByLabel("Title")).toBeVisible();
    await expect(page).toHaveURL(/\/items\/new/);
  });

  await test.step("a reload in full screen keeps the text", async () => {
    await open.click();
    await expect(close).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Title")).toHaveValue("Long note");
    await loaded(page);
    await expect(editor(page)).toContainText("Before and after");
  });

  await test.step("reading: only the paper is left, and its own title", async () => {
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Long note" })).toBeVisible();
    await open.click();
    await expect(close).toBeVisible();
    await expect(menu).toBeHidden();
    await expect(page.getByRole("button", { name: "Edit" })).toBeHidden();
    await expect(page.getByRole("group", { name: "Formatting" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "Long note" })).toHaveCount(1);
    await expect(page.getByText("Before and after")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(page.locator("[data-full-screen]")).toHaveCount(0);
  });

  await test.step("editing: Back keeps what is not saved", async () => {
    await page.getByRole("button", { name: "Edit" }).click();
    await loaded(page);
    await open.click();
    await editor(page).click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.type(" more");
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: "Edit note" })).toBeVisible();
    await expect(editor(page)).toContainText("Before and after more");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Before and after more")).toBeVisible();
    // The step before is still the page before.
    await expect(page.getByRole("heading", { level: 1, name: "Long note" })).toBeVisible();
  });
});

test("full screen that ends by itself leaves no step behind for Back", async ({ home: page }) => {
  await page.getByRole("link", { name: "Write a note" }).click();
  await loaded(page);
  await editor(page).click();
  await page.keyboard.type("Mine");
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exit full screen" })).toBeVisible();

  // The same new note changes in another tab, so the editor opens again.
  const other = await page.context().newPage();
  await other.goto("/items/new");
  await other.evaluate(() => {
    const key = Object.keys(localStorage).find((key) => key.endsWith(":my-note:text"))!;
    localStorage.setItem(key, "Theirs");
  });
  await other.close();
  // Not by its name: while it opens, the plain text box has the same one for a moment.
  await expect(page.locator(".cm-content")).toContainText("Theirs");
  await expect(page.getByRole("button", { name: "Full screen", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/items\/new/);
  // Longer than the step takes to go.
  await page.waitForTimeout(500);
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("after a reload in full screen, one Back leaves the page", async ({ home: page }) => {
  await page.getByRole("link", { name: "Write a note" }).click();
  await loaded(page);
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Exit full screen" })).toBeVisible();
  await page.reload();
  await loaded(page);
  // Longer than the old step takes to go.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/items\/new/);
  await expect(editor(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("a saved checklist is copied with its ticks, and an amount of X is not one", async ({
  home: page,
}) => {
  await page.getByRole("link", { name: "Write a note" }).click();
  await loaded(page);
  await page.getByLabel("Title").fill("Rates");
  await editor(page).click();
  await page.keyboard.type("- [x] read");
  await enter(page);
  await page.keyboard.type("draw");
  await enter(page);
  await enter(page);
  await page.keyboard.type("Then");
  await enter(page);
  await enter(page);
  await page.keyboard.type("- [X] at equilibrium: 0.2 M");
  // Away from the marks, so the boxes are drawn.
  await page.getByLabel("Title").focus();
  await expect(editor(page).getByRole("checkbox")).toHaveCount(2);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rates" })).toBeVisible();
  await expect(page.getByText("[X] at equilibrium: 0.2 M")).toBeVisible();
  const copied = await page.locator('[data-tour="item-paper"]').evaluate((paper) => {
    getSelection()!.selectAllChildren(paper);
    return getSelection()!.toString();
  });
  expect(copied).toMatch(/☑\s*read\s*☐\s*draw/);
  expect(copied).not.toMatch(/Done|Not done/);
});

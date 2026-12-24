import type { Page } from "@playwright/test";
import { expect, isWide, openFormat, test } from "./fixtures";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const file = (name: string, buffer: Buffer) => ({
  name,
  mimeType: name.endsWith(".docx") ? DOCX : "application/pdf",
  buffer,
});

async function onePage() {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.addPage();
  return Buffer.from(await doc.save());
}

// Puts these files in Sample Biology.
async function addFiles(page: Page, files: ReturnType<typeof file>[]) {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.getByLabel("Add files").setInputFiles(files);
  await expect(
    page.getByText(files.length === 1 ? "1 file added." : `${files.length} files added.`),
  ).toBeVisible();
}

const pickSubject = (page: Page, subject = "Sample Biology") =>
  page.getByLabel("Subject (optional)").selectOption(subject);

// Puts one PDF in Sample Biology and opens a format with that subject picked.
async function withFile(page: Page, bytes?: Buffer) {
  await addFiles(page, [file("Module 1.pdf", bytes ?? (await onePage()))]);
  await openFormat(page, /^Simple notes/);
  await pickSubject(page);
}

// A device that can share text and files, as Chrome on a phone: it says yes to every file.
// The last thing shared is kept to look at.
const standInForShare = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ text, files }: ShareData) =>
        void Object.assign(window, { shared: { text, files: files?.map(({ name }) => name) } }),
    });
  });
type Shared = { text: string; files?: string[] };
const shared = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared: Shared }).shared);

const task = (page: Page) => page.getByLabel("What do you need made?");
const tick = (page: Page) => page.getByRole("checkbox", { name: /Module 1/ });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const screen = (page: Page) => page.getByRole("region", { name: "What you will send" });
const fullText = (page: Page) => page.getByRole("textbox", { name: "The full text" });
// The Windows clipboard changes the line endings.
const copied = async (page: Page) =>
  (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n");
const leftBehind = (page: Page) => page.getByText("Not copied, so attach in your AI chat:");

test("the one PDF copies the prompt, and Copy text only names the files it leaves", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await withFile(page);

  await test.step("nothing goes out without a task", async () => {
    await page.evaluate(() => navigator.clipboard.writeText("before"));
    await tick(page).check();
    await button(page, "Check and send").click();
    await expect(page.getByText("Type what you need made first.")).toBeVisible();
    await expect(task(page)).toBeFocused();
    await expect(screen(page)).toHaveCount(0);
    expect(await copied(page)).toBe("before");
  });

  await test.step("then it saves the PDF and copies the text", async () => {
    await task(page).fill("Summarize the module");
    await button(page, "Check and send").click();
    // Looking sends nothing.
    await expect(screen(page)).toBeVisible();
    expect(await copied(page)).toBe("before");
    const download = page.waitForEvent("download");
    await button(page, "Make one PDF").click();
    await download;
    await expect(
      page.getByText("PDF saved and text copied. In your AI chat, attach the PDF, then paste."),
    ).toBeVisible();
    expect(await copied(page)).toContain("Summarize the module");
    expect(await copied(page)).toContain("These files go with this message: Module 1.pdf.");
    await expect(leftBehind(page)).toHaveCount(0);
  });

  await test.step("a changed task takes the message away, since the copy is old", async () => {
    await button(page, "Change Your task").click();
    await task(page).fill("Summarize the module in five lines");
    await button(page, "Check and send").click();
    await expect(screen(page)).toContainText("Summarize the module in five lines");
    await expect(page.getByText("PDF saved and text copied.")).toHaveCount(0);
  });

  await test.step("a task emptied in another tab is not copied", async () => {
    const other = await context.newPage();
    await other.goto(page.url());
    // Before the page is ready, its box is empty, and emptying it changes nothing.
    await expect(task(other)).toHaveValue("Summarize the module in five lines");
    await task(other).fill("");
    await other.close();
    // The browser tells this tab about it a moment later.
    await expect(screen(page)).not.toContainText("Summarize the module in five lines");
    await button(page, "Make one PDF").click();
    await expect(screen(page)).toHaveCount(0);
    await expect(task(page)).toBeFocused();
    await expect(page.getByText("Type what you need made first.")).toBeVisible();
    await task(page).fill("Summarize the module in five lines");
    await button(page, "Check and send").click();
  });

  await test.step("Copy text only names the ticked file", async () => {
    await button(page, "Copy text only").click();
    await expect(leftBehind(page)).toHaveText(
      "Not copied, so attach in your AI chat: Module 1.pdf.",
    );
  });

  await test.step("with nothing ticked, there is no such line", async () => {
    await button(page, "Change Attach these yourself").click();
    await expect(tick(page)).toBeFocused();
    await tick(page).uncheck();
    await button(page, "Check and send").click();
    await button(page, "Copy text only").click();
    await expect(page.getByText("Andam na! Copied.")).toBeVisible();
    await expect(leftBehind(page)).toHaveCount(0);
    expect(await copied(page)).toContain("I picked no files");
  });

  await test.step("the place for the answer is one tap away", async () => {
    // It is on the form, which stays out of sight until then.
    await expect(page.getByRole("heading", { name: "Save the answer" })).toHaveCount(0);
    await button(page, "Paste the answer here").click();
    await expect(page.getByRole("heading", { name: "Save the answer" })).toBeInViewport();
    await expect(page.getByLabel("Title")).toBeFocused();
  });

  await test.step("another subject unticks the file and says so", async () => {
    await tick(page).check();
    await page.getByLabel("Subject (optional)").selectOption("");
    await expect(
      page.getByText("Unticked, since the subject changed: Module 1.pdf."),
    ).toBeVisible();
    await pickSubject(page);
    await expect(tick(page)).not.toBeChecked();
  });
});

test("when copying is blocked, the text is left selected", async ({ home: page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("Blocked."));
  });
  await withFile(page);
  await task(page).fill("Summarize the module");
  await tick(page).check();
  await button(page, "Check and send").click();
  const selected = async () => {
    await expect(page.getByText("Your browser blocked copying.")).toBeVisible();
    await expect(fullText(page)).toBeFocused();
    const selection = await page.evaluate(() => getSelection()?.toString());
    expect(selection?.trimEnd()).toBe(await fullText(page).textContent());
  };

  await test.step("by the one PDF, which holds the file", async () => {
    const download = page.waitForEvent("download");
    await button(page, "Make one PDF").click();
    await download;
    await expect(page.getByText("Saved. Attach the PDF in your AI chat.")).toBeVisible();
    await selected();
    await expect(leftBehind(page)).toHaveCount(0);
  });

  await test.step("by Copy text only, which leaves the file", async () => {
    await page.locator("summary", { hasText: "The full text" }).click();
    await expect(fullText(page)).toBeHidden();
    await button(page, "Copy text only").click();
    await selected();
    await expect(leftBehind(page)).toContainText("Module 1.pdf");
  });
});

test("with nothing in the PDF, it still says the text was copied", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await withFile(page, Buffer.from("not a PDF"));
  await task(page).fill("Summarize the module");
  await tick(page).check();
  await button(page, "Check and send").click();
  await button(page, "Make one PDF").click();
  await expect(page.getByText("No PDF was saved. The text was copied.")).toBeVisible();
});

// Adds a note to Sample Biology.
async function addNote(page: Page, title: string, text: string) {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.getByRole("link", { name: "Write a note" }).click();
  await expect(page.getByRole("button", { name: "Bold", exact: true })).toBeEnabled();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("textbox", { name: "Note", exact: true }).click();
  await page.keyboard.type(text);
  await button(page, "Save").click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

test("the text on the screen is the text that is copied and shared", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await standInForShare(page);
  const pdf = await onePage();
  await addFiles(page, [
    file("Module 1.pdf", pdf),
    file("Module 2.pdf", pdf),
    file("Module 3.pdf", pdf),
    file("Sheet.docx", Buffer.from("made up")),
  ]);
  await addNote(page, "Cell notes", "The nucleus is in control.");

  // Shows the text, copies it, shares it, and checks that all three are the same.
  async function same() {
    await page.locator("summary", { hasText: "The full text" }).click();
    const text = await fullText(page).textContent();
    await button(page, "Copy text only").click();
    await expect(page.getByText("Andam na! Copied.")).toBeVisible();
    expect(await copied(page)).toBe(text);
    await page.evaluate(() => navigator.clipboard.writeText("before"));
    await button(page, "Share to AI app").click();
    await expect(page.getByText(/^Is the text in the chat\?/)).toBeVisible();
    expect((await shared(page)).text).toBe(text);
    // Copied too, in case the app leaves it out.
    await expect(page.getByText("The text is copied too")).toBeVisible();
    expect(await copied(page)).toBe(text);
    return text!;
  }

  await test.step("with none of them", async () => {
    await openFormat(page, /^Letter/);
    await task(page).fill("A letter to the principal\n\nabout the $5 fee");
    await button(page, "Check and send").click();
    await expect(screen(page)).toContainText("No files go with it");
    // A letter needs no sheet or results.
    await expect(page.getByText("Attach your professor's sheet")).toHaveCount(0);
    await expect(screen(page)).toContainText('Gemini may show as "Add to Chat"');
    await expect(page.getByText("Gemini can leave out the text")).toHaveCount(0);
    const text = await same();
    expect(text).toContain("## My task\nA letter to the principal\n\nabout the $5 fee\n");
    expect((await shared(page)).files).toBeUndefined();
    await expect(page.getByText("Is the text in the chat?", { exact: true })).toBeVisible();
  });

  await test.step("with only a file the browser cannot share", async () => {
    await openFormat(page, /^Letter/);
    await pickSubject(page);
    await page.getByRole("checkbox", { name: /Sheet/ }).check();
    await button(page, "Check and send").click();
    await expect(screen(page)).toContainText("No files go with it");
    await same();
    expect((await shared(page)).files).toBeUndefined();
    // No file was handed over, so it asks about the text only.
    await expect(page.getByText("Is the text in the chat?", { exact: true })).toBeVisible();
    await expect(page.getByText("Attach these in the chat yourself: Sheet.docx.")).toBeVisible();
  });

  await test.step("with results and no files", async () => {
    await openFormat(page, /^Lab worksheet/);
    await task(page).fill("Activity 4");
    await button(page, "Check and send").click();
    await expect(page.getByText("No files. Attach your professor's sheet in the chat.")).toBeVisible();
    await expect(screen(page)).toContainText("Data tables");
    expect(await same()).toContain("Data tables (COPY EXACTLY");
    // Files come from a subject, so that is where Change leads.
    await button(page, "Change Files").click();
    await expect(page.getByLabel("Subject (optional)")).toBeFocused();
  });

  await test.step("with a note, files and results", async () => {
    await pickSubject(page);
    await page.locator("summary", { hasText: "Your notes" }).click();
    await page.getByLabel("Cell notes").check();
    for (const name of [/Module 1/, /Module 2/, /Module 3/, /Sheet/]) {
      await page.getByRole("checkbox", { name }).check();
    }
    await button(page, "Check and send").click();

    // Said before the tap: what goes, what does not, and the one PDF for many files.
    await expect(screen(page)).toContainText("3 files go with it");
    const block = (name: string) =>
      screen(page).locator("section").filter({ has: page.getByRole("heading", { name }) });
    await expect(block("Files that go").getByRole("listitem")).toHaveText([
      /Module \d\.pdf/,
      /Module \d\.pdf/,
      /Module \d\.pdf/,
    ]);
    await expect(block("Attach these yourself").getByRole("listitem")).toHaveText("Sheet.docx");
    await expect(page.getByText("You ticked 4 files.")).toBeVisible();
    await expect(page.getByText("Gemini can leave out the text")).toBeVisible();
    await expect(page.getByText("One PDF cannot hold: Sheet.docx.")).toBeVisible();

    const text = await same();
    expect(text).toContain("For: Sample Biology\nActivity 4\n");
    expect(text).toContain("The nucleus is in control.\n--- End of note: Cell notes ---");
    // What the user wrote is marked, and the format's words are not.
    await expect(fullText(page).locator("mark")).toHaveText([
      "Sample Biology",
      "Activity 4",
      "The nucleus is in control.",
    ]);
    expect((await shared(page)).files?.toSorted()).toEqual([
      "Module 1.pdf",
      "Module 2.pdf",
      "Module 3.pdf",
    ]);
    await expect(
      page.getByText("Is the text in the chat? Are your files there?"),
    ).toBeVisible();
    await expect(page.getByText("Attach these in the chat yourself: Sheet.docx.")).toBeVisible();
  });

  await test.step("Copy text again copies the same text and keeps the questions", async () => {
    const text = await fullText(page).textContent();
    await page.evaluate(() => navigator.clipboard.writeText("before"));
    await button(page, "Copy text again").click();
    await expect(page.getByText("Andam na! Copied.")).toBeVisible();
    expect(await copied(page)).toBe(text);
    await expect(page.getByText(/^Is the text in the chat\?/)).toBeVisible();
    await expect(leftBehind(page)).toHaveCount(0);
  });
});

test("a PDF is not saved once its screen is left, since a file may be missing from it", async ({
  home: page,
}) => {
  await addFiles(page, [
    file("Module 1.pdf", await onePage()),
    file("Broken.pdf", Buffer.from("not a PDF")),
  ]);
  await openFormat(page, /^Simple notes/);
  await pickSubject(page);
  await task(page).fill("Summarize the module");
  await tick(page).check();
  await page.getByRole("checkbox", { name: /Broken/ }).check();
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));

  await test.step("Back while it works: no PDF", async () => {
    let letGo = () => {};
    const held = new Promise<void>((resolve) => (letGo = resolve));
    let asked = 0;
    await page.route(/\/files\/[^/]+$/, async (route) => {
      asked += 1;
      await held;
      await route.continue();
    });
    await button(page, "Check and send").click();
    await button(page, "Make one PDF").click();
    await expect.poll(() => asked).toBe(1);
    await page.goBack();
    await expect(screen(page)).toHaveCount(0);
    letGo();
    // The other file is asked for next, so the work goes on, and then has time to end.
    await expect.poll(() => asked).toBe(2);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);
    expect(downloads).toEqual([]);
    await page.unrouteAll();
  });

  await test.step("on the screen: a PDF, and what is not in it", async () => {
    await button(page, "Check and send").click();
    await button(page, "Make one PDF").click();
    await expect(
      page.getByText("1 file did not load or could not be read, so it is not in it."),
    ).toBeVisible();
    await expect.poll(() => downloads.length).toBe(1);
  });
});

test("more files than one share takes are named before the tap", async ({ home: page }) => {
  await standInForShare(page);
  const pdf = await onePage();
  await addFiles(
    page,
    Array.from({ length: 11 }, (_, n) => file(`Module ${n + 1}.pdf`, pdf)),
  );
  await openFormat(page, /^Simple notes/);
  await pickSubject(page);
  await task(page).fill("Summarize the modules");
  for (const box of await page.getByRole("checkbox", { name: /Module/ }).all()) await box.check();
  await button(page, "Check and send").click();

  await expect(screen(page)).toContainText("10 files go with it");
  const attach = screen(page)
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Attach these yourself" }) });
  await expect(attach.getByRole("listitem")).toHaveCount(1);
  await expect(attach).toContainText(
    "Your browser shares 10 files at a time. Make one PDF, or attach these in the chat.",
  );
  const left = (await attach.getByRole("listitem").textContent())!;

  await test.step("too big together, told once they are loaded", async () => {
    await page.evaluate(() => {
      Object.defineProperty(File.prototype, "size", { configurable: true, get: () => 6e6 });
    });
    await button(page, "Share to AI app").click();
    await expect(page.getByText("These files are too big to share together.")).toBeVisible();
    await expect(page.getByText("Your files are ready.")).toHaveCount(0);
    expect(await shared(page)).toBeUndefined();
    await page.evaluate(() => void delete (File.prototype as { size?: number }).size);
  });

  await test.step("ten go, and the other one is named again", async () => {
    await button(page, "Share to AI app").click();
    await expect(page.getByText("Is the text in the chat? Are your files there?")).toBeVisible();
    const { files } = await shared(page);
    expect(files).toHaveLength(10);
    expect(files).not.toContain(left);
    await expect(page.getByText(`Attach these in the chat yourself: ${left}.`)).toBeVisible();
  });
});

test("a ticked note can be the source, so no sheet is asked for", async ({ home: page }) => {
  await addNote(page, "Cell notes", "The nucleus is in control.");
  const noFiles = page.getByText("No files. Attach your professor's sheet in the chat.");
  const check = async (format: RegExp) => {
    await openFormat(page, format);
    await pickSubject(page);
    await task(page).fill("Cells");
    await button(page, "Check and send").click();
    await expect(noFiles).toBeVisible();
    await button(page, "Back").click();
    await page.locator("summary", { hasText: "Your notes" }).click();
    await page.getByLabel("Cell notes").check();
    await button(page, "Check and send").click();
    await expect(screen(page)).toContainText("Cell notes");
  };
  await check(/^Simple notes/);
  await expect(noFiles).toHaveCount(0);
  // Its data tables are the user's own results, which a note does not replace.
  await check(/^Lab worksheet/);
  await expect(noFiles).toBeVisible();
});

test("a share the browser refuses says so, and a late one asks for one more tap", async ({
  home: page,
}) => {
  await page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: () => true,
      share: async () => {
        throw new DOMException("No.", "NotAllowedError");
      },
    });
  });
  await withFile(page);
  await task(page).fill("Summarize the module");
  await tick(page).check();
  await button(page, "Check and send").click();
  await button(page, "Share to AI app").click();
  await expect(page.getByText("Your files are ready. Tap Share to AI app once more.")).toBeVisible();
  // The files were ready this time, so one more tap would not help.
  await button(page, "Share to AI app").click();
  await expect(page.getByText("Sharing did not work.")).toBeVisible();
  await expect(page.getByText("Your files are ready.")).toHaveCount(0);
  await expect(page.getByText(/^Is the text in the chat\?/)).toHaveCount(0);
});

test("Change and Back return to the form with nothing lost", async ({ home: page }) => {
  await withFile(page);
  await task(page).fill("Summarize the module");
  await tick(page).check();
  const url = page.url();
  const kept = async () => {
    await expect(screen(page)).toHaveCount(0);
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1, name: "Simple notes" })).toBeVisible();
    await expect(task(page)).toHaveValue("Summarize the module");
    await expect(tick(page)).toBeChecked();
    await expect(page.getByLabel("Subject (optional)").locator("option:checked")).toHaveText(
      "Sample Biology",
    );
  };
  const open = async () => {
    await button(page, "Check and send").click();
    await expect(screen(page)).toBeVisible();
    // Only the screen is there: no menu, and no form behind it.
    await expect(task(page)).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
  };

  await test.step("each Change goes to its part", async () => {
    await open();
    await button(page, "Change Your task").click();
    await kept();
    await expect(task(page)).toBeFocused();
    await expect(task(page)).toBeInViewport();
    await open();
    await button(page, "Change Attach these yourself").click();
    await kept();
    await expect(tick(page)).toBeFocused();
    await expect(tick(page)).toBeInViewport();
    await open();
    await button(page, "Change The AI will write").click();
    await kept();
    const parts = page.getByRole("heading", { name: "Parts in this format" });
    await expect(parts).toBeInViewport();
    // It stays there: the browser's own scroll came first.
    await page.waitForTimeout(300);
    await expect(parts).toBeInViewport();
  });

  await test.step("the browser's Back, the screen's Back and Escape close it", async () => {
    await open();
    await page.goBack();
    await kept();
    await expect(button(page, "Check and send")).toBeFocused();
    await open();
    await button(page, "Back").click();
    await kept();
    await open();
    await page.keyboard.press("Escape");
    await kept();
  });

  await test.step("one more Back leaves the page, so no step is left over", async () => {
    await page.goBack();
    await expect(page).toHaveURL("/formats");
  });

  await test.step("a reload closes it and keeps the task", async () => {
    await page.goForward();
    await open();
    await page.reload();
    await expect(task(page)).toHaveValue("Summarize the module");
    await expect(screen(page)).toHaveCount(0);
  });
});

test("the screen fits a narrow phone and a laptop", async ({ home: page }) => {
  await standInForShare(page);
  await withFile(page);
  await task(page).fill(`Summarize ${"averylongwordwithnospaces".repeat(8)}`);
  await tick(page).check();
  await button(page, "Check and send").click();
  await page.locator("summary", { hasText: "The full text" }).click();
  for (const width of isWide(page) ? [768, 1440] : [320, 375]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  }
});

import type { Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { expect, openSettings, signIn, signOut, test } from "./fixtures";

test("a format shared by a code reaches a classmate, who reads it first", async ({
  home: page,
  browser,
  nextStudent,
}) => {
  await page.goto("/formats");
  await page.getByText("More ways to get formats").click();
  await page.getByRole("link", { name: "Share formats" }).click();
  await page.getByRole("textbox", { name: "Name of what you share" }).fill("Chem 101");
  await page.getByRole("checkbox", { name: "Simple notes" }).check();
  await page.getByRole("button", { name: "Make a code" }).click();
  await expect(page.getByText("Your code is ready")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What you share now" })).toBeFocused();
  const code = (await page.getByText(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/).textContent())!;

  const context = await browser.newContext();
  const classmate = await context.newPage();
  await signIn(classmate, (await nextStudent()).email);
  await expect(classmate.getByRole("heading", { level: 1 })).toBeVisible();
  await classmate.goto("/formats/join");
  const box = classmate.getByRole("textbox", { name: "Code from a classmate" });
  await box.fill("AAAAA-AAAAA");
  await classmate.getByRole("button", { name: "Look it up" }).click();
  await expect(classmate.getByText("No formats have this code.")).toBeVisible();
  await box.fill(code.toLowerCase());
  await classmate.getByRole("button", { name: "Look it up" }).click();
  await expect(classmate.getByRole("heading", { name: "Chem 101" })).toBeVisible();
  await classmate.getByRole("button", { name: "Add to my formats" }).click();
  await expect(classmate.getByText("1 format added to your own formats.")).toBeVisible();
  await classmate.getByRole("link", { name: "Open my formats" }).click();
  await expect(classmate.getByRole("heading", { name: "Your own formats" })).toBeVisible();
  await context.close();

  await page.reload();
  await expect(page.getByText("1 person joined.")).toBeVisible();
  await page.getByRole("button", { name: "Delete: Chem 101" }).click();
  await page.getByRole("button", { name: /^Yes, delete it/ }).click();
  await expect(page.getByText(code)).toHaveCount(0);
});

const ANSWER =
  "NAME: Field report\nPART: Results\nFILLED BY: MY DATA\nWRITE: A table.\nPART: Summary\nFILLED BY: AI\nWRITE: One paragraph.\nRULE: One page.";

test("a teacher's instructions become a format with an AI chat, and the user checks it", async ({
  home: page,
}) => {
  await page.goto("/formats");
  await page.getByText("More ways to get formats").click();
  await expect(page.getByRole("link", { name: "Join with a code" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Use my teacher's instructions" })).toHaveCount(0);
  await page.getByRole("link", { name: "Make your own format" }).click();
  await page.getByRole("link", { name: /^Use my teacher's instructions/ }).click();

  // A button that is off says why.
  const prompt = page.getByRole("button", { name: "Copy prompt" });
  await expect(prompt).toBeDisabled();
  await expect(prompt).toHaveAccessibleDescription("Paste text or pick a file first.");
  const given = page.getByRole("textbox", { name: "What your teacher gave you" });
  await expect(given).toHaveAccessibleDescription(
    "Take out names and scores. This text goes to the AI. Do not type classmates' or pupils' names or grades.",
  );
  await given.fill("I. Title\nII. Results");
  await expect(prompt).toBeEnabled();
  await expect(page.getByText("Paste text or pick a file first.")).toHaveCount(0);

  const answer = page.getByRole("textbox", { name: "The AI's answer" });
  const show = page.getByRole("button", { name: "Show me the parts" });
  await expect(show).toBeDisabled();
  await expect(show).toHaveAccessibleDescription("Paste the whole reply from your AI chat.");
  await answer.fill("Sorry, no.");
  await show.click();
  await expect(page.getByText("There are no parts in this answer.")).toBeVisible();
  await answer.fill(ANSWER);
  await show.click();
  await expect(page.getByText("Check each part against what your teacher gave you.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue("Field report");
  await expect(page.getByRole("radio", { name: "My own results, copied exactly" }).first()).toBeChecked();
  await page.getByRole("button", { name: "See how it will look" }).click();
  await page.getByRole("button", { name: "Save and use it" }).click();
  await expect(page).toHaveURL(/\/fill\//);
  await expect(page.getByRole("heading", { level: 1, name: "Field report" })).toBeVisible();

  // It is saved, so the next one starts empty.
  await page.goto("/formats/sample");
  await expect(given).toHaveValue("");
  await expect(answer).toHaveValue("");
  await expect(page.getByRole("button", { name: "Open the parts" })).toHaveCount(0);
});

test("a part that sounds like the user's own work becomes hers with one tap, and stays so when saved", async ({
  home: page,
}) => {
  const part = (title: string) =>
    page.getByRole("listitem").filter({ has: page.locator(`input[value="${title}"]`) });
  const mine = (title: string) =>
    page.getByRole("button", { name: `My own results, copied exactly: ${title}` });
  await page.goto("/formats/sample");
  await page
    .getByRole("textbox", { name: "The AI's answer" })
    .fill(
      ["Objectives", "Materials", "Procedure", "Conclusion"]
        .map((title) => `PART: ${title}\nFILLED BY: AI\nWRITE: One short list.`)
        .join("\n")
        .replace(/^/, "NAME: Lab report\n"),
    );
  await page.getByRole("button", { name: "Show me the parts" }).click();

  await expect(page.getByRole("button", { name: /^My own results, copied exactly: / })).toHaveCount(2);
  // The note changes nothing by itself.
  await expect(page.getByRole("radio", { name: "The AI writes it", checked: true })).toHaveCount(4);

  // A part whose heading she changes keeps its button, with the new heading.
  await page.locator('input[value="Procedure"]').fill("Steps we took");
  await expect(mine("Steps we took")).toBeVisible();
  await page.locator('input[value="Steps we took"]').fill("Procedure");

  await mine("Materials").click();
  await expect(page.locator("p", { hasText: /^Changed\. "Materials"/ })).toBeFocused();
  await expect(mine("Materials")).toHaveCount(0);
  await expect(mine("Procedure")).toBeVisible();
  const own = page.getByRole("radio", { name: "My own results, copied exactly", checked: true });
  await expect(own).toHaveCount(1);
  await expect(part("Materials").getByRole("radio", { name: "My own results, copied exactly" })).toBeChecked();

  // Changed back, the line about it goes away, and a second tap works the same.
  await part("Materials").getByText("The AI writes it").click();
  await expect(page.locator("p", { hasText: /^Changed\./ })).toHaveCount(0);
  await mine("Materials").click();
  await expect(page.locator("p", { hasText: /^Changed\. "Materials"/ })).toBeFocused();

  await page.getByRole("button", { name: "See how it will look" }).click();
  await page.getByRole("button", { name: "Save and use it" }).click();
  await expect(page).toHaveURL(/\/fill\//);
  await page.getByRole("link", { name: "Edit this format" }).click();
  await expect(own).toHaveCount(1);
  await expect(part("Materials").getByRole("radio", { name: "My own results, copied exactly" })).toBeChecked();
  await expect(part("Procedure").getByRole("radio", { name: "The AI writes it" })).toBeChecked();
});

test("the instructions, the answer and the changed parts stay until she starts over or signs out", async ({
  home: page,
}) => {
  const given = page.getByRole("textbox", { name: "What your teacher gave you" });
  const answer = page.getByRole("textbox", { name: "The AI's answer" });
  const name = page.getByRole("textbox", { name: "Name of this format" });
  const show = page.getByRole("button", { name: "Show me the parts" });
  const back = page.getByRole("button", { name: "Back to the instructions" });
  await page.goto("/formats/sample");
  await given.fill("My private guide");
  await answer.fill(ANSWER);
  await page.reload();
  await expect(given).toHaveValue("My private guide");
  await expect(answer).toHaveValue(ANSWER);

  // Back keeps what was changed in the parts, and so does a reload.
  await show.click();
  await name.fill("My private report");
  await back.click();
  await expect(given).toHaveValue("My private guide");
  await show.click();
  await expect(name).toHaveValue("My private report");
  await page.reload();
  await expect(name).toHaveValue("My private report");

  // Another answer takes the place of changed parts only after a yes.
  await back.click();
  await answer.fill(ANSWER.replace("Field report", "Trip report"));
  await show.click();
  await expect(page.locator("p", { hasText: "You changed the parts you had." })).toBeFocused();
  await page.getByRole("button", { name: "No, keep my changes" }).click();
  await expect(name).toHaveValue("My private report");
  await back.click();
  await show.click();
  await page.getByRole("button", { name: "Yes, use the new parts" }).click();
  await expect(name).toHaveValue("Trip report");

  await back.click();
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Yes, start over" }).click();
  await expect(given).toHaveValue("");
  await expect(answer).toHaveValue("");

  await given.fill("My private guide");
  await answer.fill(ANSWER);
  await show.click();
  await name.fill("My private report");
  await openSettings(page);
  await signOut(page);
  await expect(page).toHaveURL("/sign-in");
  const kept = await page.evaluate(() => JSON.stringify(localStorage));
  expect(kept).not.toContain("My private");
  expect(kept).not.toContain("Field report");
});

// The test servers have no AI key, so the page is told that the built-in AI is on, and its
// answer is put in place of "The built-in AI is off". Opened by a link, so nothing is drawn twice.
async function openWithAi(page: Page) {
  const calls: (() => void)[] = [];
  await page.route(/\/formats\/sample/, async (route) => {
    const isCall = route.request().method() === "POST";
    if (isCall) await new Promise<void>((resolve) => calls.push(resolve));
    const response = await route.fetch();
    const share = '{"left":5,"limit":20,"sharedUsedUp":false}';
    const body = (await response.text())
      .replace('"initialShare":null', `"initialShare":${share}`)
      .replace(/\{"error":"The built-in AI is off[^}]*\}/, `{"answer":${JSON.stringify(ANSWER)},"share":${share}}`);
    await route.fulfill({ response, body });
  });
  await page.goto("/formats/new");
  await page.getByRole("link", { name: /^Use my teacher's instructions/ }).click();
  await expect(page.getByRole("button", { name: "Find the parts" })).toBeVisible();
  return async () => {
    await expect.poll(() => calls.length).toBe(1);
    calls.pop()!();
  };
}

test("a late AI answer changes no parts that are open, and never wins over a pasted one", async ({
  home: page,
}) => {
  const answerNow = await openWithAi(page);
  const answer = page.getByRole("textbox", { name: "The AI's answer" });
  const name = page.getByRole("textbox", { name: "Name of this format" });
  const find = page.getByRole("button", { name: "Find the parts" });
  const show = page.getByRole("button", { name: "Show me the parts" });
  const open = page.getByRole("button", { name: "Open the parts" });
  const mine = ANSWER.replace("Field report", "My own report");
  await page.getByRole("textbox", { name: "What your teacher gave you" }).fill("I. Results");
  await answer.fill(mine);
  await show.click();
  await expect(name).toHaveValue("My own report");
  await page.getByRole("button", { name: "Back to the instructions" }).click();

  // The AI is for people 18 and older, so its button waits for the tick.
  await expect(find).toBeDisabled();
  await expect(find).toHaveAccessibleDescription(/^The AI service, Groq, asks for this\./);
  await page.getByRole("checkbox", { name: "I am 18 or older" }).check();

  // While the AI works, no way leads to the parts, and each button says why.
  await find.click();
  for (const button of [open, show, page.getByRole("button", { name: "Start over" })]) {
    await expect(button).toBeDisabled();
    await expect(button).toHaveAccessibleDescription(/^Wait for the AI\./);
  }
  const pasted = ANSWER.replace("Field report", "Pasted report");
  await answer.fill(pasted);
  await answerNow();
  await expect(show).toBeEnabled();
  await expect(answer).toHaveValue(pasted);
  await expect(name).toHaveCount(0);
  await open.click();
  await expect(name).toHaveValue("My own report");

  // With nothing pasted meanwhile, the AI's answer opens.
  await page.getByRole("button", { name: "Back to the instructions" }).click();
  await find.click();
  await answerNow();
  await expect(name).toHaveValue("Field report");
});

test("the parts of an answer that stopped before its end say so", async ({ home: page }) => {
  // No AI key in the tests, so the page and the reply are changed on their way.
  const share = { left: 5, limit: 20, sharedUsedUp: false };
  let reply = ANSWER;
  await page.route(/\/formats\/sample/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace('"initialShare":null', `"initialShare":${JSON.stringify(share)}`)
      .replace(
        /\{"error":"The built-in AI is off[^}]*\}/,
        JSON.stringify({ answer: reply, cut: true, share }),
      );
    await route.fulfill({ response, body });
  });
  // Opened from its link, since the first load of a page writes its data another way.
  await page.goto("/formats/new");
  await page.getByRole("link", { name: /^Use my teacher's instructions/ }).click();
  await page.getByRole("textbox", { name: "What your teacher gave you" }).fill("A guide");
  await page.getByRole("checkbox", { name: /18 or older/ }).check();
  await page.getByRole("button", { name: "Find the parts" }).click();

  const warning = page.getByText("The answer stopped before the end");
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue("Field report");
  await expect(warning).toBeVisible();

  // It stays when a second answer is cut too, and she keeps the parts she changed.
  await page.getByRole("textbox", { name: "Name of this format" }).fill("My report");
  await page.getByRole("button", { name: "Back to the instructions" }).click();
  reply = ANSWER.replace("Field report", "Second report");
  await page.getByRole("button", { name: "Find the parts" }).click();
  await page.getByRole("button", { name: "No, keep my changes" }).click();
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue("My report");
  await expect(warning).toBeVisible();

  // The parts of a whole answer open without it.
  await page.getByRole("button", { name: "Back to the instructions" }).click();
  await page
    .getByRole("textbox", { name: "The AI's answer" })
    .fill(ANSWER.replace("Field report", "Trip report"));
  await page.getByRole("button", { name: "Show me the parts" }).click();
  await page.getByRole("button", { name: "Yes, use the new parts" }).click();
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue("Trip report");
  await expect(warning).toHaveCount(0);
});

test("starting over stops a file that is still being read", async ({ home: page }) => {
  await page.goto("/formats/sample");
  const given = page.getByRole("textbox", { name: "What your teacher gave you" });
  const file = page.locator('input[type="file"]');
  await given.fill("Typed first");
  await expect(file).toBeEnabled();
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Text of the file", { x: 50, y: 700, font: await pdf.embedFont("Helvetica") });
  // The reader's script waits, so the file is still being read.
  let letGo = () => {};
  const gone = new Promise<void>((resolve) => (letGo = resolve));
  let waiting = 0;
  await page.route("**/_next/static/**", async (route) => {
    waiting++;
    await gone;
    await route.continue();
  });
  const pick = async () =>
    file.setInputFiles({
      name: "guide.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    });
  await pick();
  await expect.poll(() => waiting).toBeGreaterThan(0);
  await expect(page.getByText("Reading the file...")).toBeVisible();
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Yes, start over" }).click();
  await expect(page.getByText("Reading the file...")).toHaveCount(0);
  letGo();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  await expect(given).toHaveValue("");
  // The same file does fill the box when nothing stops it.
  await pick();
  await expect(given).toHaveValue(/Text of the file/, { timeout: 20_000 });
});

test("someone whose course is not listed can ask for it", async ({ home: page }) => {
  await page.goto("/course");
  await page.getByRole("radio", { name: "My program isn't here" }).check();
  await page.getByRole("textbox", { name: "Name of your program" }).fill("BS Tourism");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/formats?try=1");
  await page.getByRole("button", { name: "Ask for my program" }).click();
  await expect(page.getByText("Asked. Thank you.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Asked. Thank you.")).toBeVisible();
});

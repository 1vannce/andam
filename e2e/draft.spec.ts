import type { Page } from "@playwright/test";
import { copyPrompt, expect, openFormat, openSettings, test } from "./fixtures";

const ask = (page: Page) => page.getByRole("button", { name: "No AI app? Get a draft here" });
const age = (page: Page) => page.getByRole("checkbox", { name: "I am 18 or older" });
const task = (page: Page) => page.getByLabel("What do you need made?");

// The test servers have no AI key, so the page is told that the built-in AI is on, and `reply`
// takes the place of "The built-in AI is off".
async function turnAiOn(page: Page, reply: Record<string, unknown> = {}) {
  await page.route(/\/fill\//, async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace('"ai":null', '"ai":{"left":5,"limit":20,"sharedUsedUp":false}')
      .replace(/\{"error":"The built-in AI is off[^}]*\}/, JSON.stringify(reply));
    await route.fulfill({ response, body });
  });
}

test("with no AI key there is no draft link, and an answer comes with a line to say AI was used", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openFormat(page, /^Letter/);
  await expect(page.getByText("Do not type classmates' or pupils' names or grades.")).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
  await task(page).fill("A letter to the dean");
  await copyPrompt(page);

  const line = page.getByText("I used an AI tool to help make this work.");
  await expect(line).toHaveCount(0);
  await page.getByLabel("The answer").fill("Dear Dean,");
  await expect(page.getByText("Your school may ask you to say you used AI.")).toBeVisible();
  await expect(line).toBeVisible();
  await page.getByRole("button", { name: "Copy this line" }).click();
  await expect(page.getByText("Copied. Paste it in your work if you need it.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "I used an AI tool to help make this work.",
  );
  // The answer itself stays as it was pasted.
  await expect(page.getByLabel("The answer")).toHaveValue("Dear Dean,");
});

test("the draft card opens from its link, and the draft goes in the answer box", async ({
  home: page,
}) => {
  const share = { left: 4, limit: 20, sharedUsedUp: false };
  await turnAiOn(page, { answer: "Dear Dean,", cut: false, share });
  await openFormat(page, /^Letter/);
  const get = page.getByRole("button", { name: "Get a draft", exact: true });
  await expect(ask(page)).toHaveAttribute("aria-expanded", "false");
  await expect(get).toHaveCount(0);
  await task(page).fill("A letter to the dean");
  await ask(page).click();
  await expect(page.getByText("Your files and notes are not sent.")).toBeVisible();
  await expect(page.getByText("5 of 20 left today (Groq)")).toBeVisible();
  await age(page).check();
  await get.click();
  await expect(page.getByLabel("The answer")).toHaveValue("Dear Dean,");
  await expect(page.getByText("4 of 20 left today (Groq)")).toBeVisible();
});

test("a day that is used up says so, and turns the button off", async ({ home: page }) => {
  await turnAiOn(page, { share: { left: 0, limit: 20, sharedUsedUp: true } });
  await openFormat(page, /^Letter/);
  await task(page).fill("A letter to the dean");
  await ask(page).click();
  await age(page).check();
  await page.getByRole("button", { name: "Get a draft", exact: true }).click();
  await expect(page.getByText("The free AI is used up for today.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Get a draft", exact: true })).toBeDisabled();

  // Coming back to the page, such as on the next day, gets a new count.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("5 of 20 left today (Groq)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Get a draft", exact: true })).toBeEnabled();
});

test("a format that needs the student's own results has no draft, and says why", async ({
  home: page,
}) => {
  await turnAiOn(page);
  await openFormat(page, /^Lab worksheet/);
  await expect(page.getByText("This format needs your own results")).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
});

test("the built-in AI waits for the tick that says 18 or older, and nothing else does", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await turnAiOn(page, { answer: "Dear Dean,", cut: false });
  await openFormat(page, /^Letter/);
  const get = page.getByRole("button", { name: "Get a draft", exact: true });
  await task(page).fill("A letter to the dean");
  await ask(page).click();
  await expect(age(page)).not.toBeChecked();
  await expect(get).toBeDisabled();
  await expect(page.getByText("The AI service, Groq, asks for this.")).toBeVisible();

  // Without it, the way through her own AI chat works.
  await copyPrompt(page);
  await expect(get).toBeDisabled();

  // A wrong tick can be taken back.
  await age(page).check();
  await expect(get).toBeEnabled();
  await age(page).uncheck();
  await expect(get).toBeDisabled();
  await age(page).check();

  // It is asked once, on every page that uses the AI.
  await openFormat(page, /^Script/);
  await ask(page).click();
  await expect(get).toBeEnabled();
  await expect(age(page)).toHaveCount(0);

  const kept = () => page.evaluate(() => Object.keys(localStorage).join());
  expect(await kept()).toContain("ai:adult");
  await openSettings(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  expect(await kept()).not.toContain("ai:adult");
});

test("an answer a draft took the place of can be put back, also where there is no draft now", async ({
  home: page,
}) => {
  await turnAiOn(page, { answer: "Dear Dean,", cut: false });
  await openFormat(page, /^Letter/);
  await task(page).fill("A letter to the dean");
  await ask(page).click();
  await age(page).check();
  const get = page.getByRole("button", { name: "Get a draft", exact: true });
  await get.click();
  await page.getByLabel("The answer").fill("My own letter");
  await get.click();
  await expect(page.getByLabel("The answer")).toHaveValue("Dear Dean,");

  // The built-in AI is off after this, so the card is gone.
  await page.unroute(/\/fill\//);
  await page.reload();
  await expect(ask(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Put back the answer you had" }).click();
  await expect(page.getByLabel("The answer")).toHaveValue("My own letter");
  await expect(page.getByRole("button", { name: "Put back the answer you had" })).toHaveCount(0);
});

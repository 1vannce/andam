import { expect, openSettings, signIn, test } from "./fixtures";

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
  await expect(given).toHaveAccessibleDescription("Take out names and scores. This text goes to the AI.");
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
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  const kept = await page.evaluate(() => JSON.stringify(localStorage));
  expect(kept).not.toContain("My private");
  expect(kept).not.toContain("Field report");
});

test("someone whose course is not listed can ask for it", async ({ home: page }) => {
  await page.goto("/course");
  await page.getByRole("radio", { name: "My course isn't here" }).check();
  await page.getByRole("textbox", { name: "Name of your course" }).fill("BS Tourism");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/formats");
  await page.getByRole("button", { name: "Ask for my course" }).click();
  await expect(page.getByText("Asked. Thank you.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Asked. Thank you.")).toBeVisible();
});

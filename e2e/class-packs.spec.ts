import { expect, signIn, test } from "./fixtures";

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

test("a sample becomes a format with an AI chat, and the user checks it", async ({ home: page }) => {
  await page.goto("/formats/sample");
  const prompt = page.getByRole("button", { name: "Copy prompt" });
  await page.getByRole("textbox", { name: "Text of the sample" }).fill("I. Title\nII. Results");
  await expect(prompt).toBeEnabled();
  const answer = page.getByRole("textbox", { name: "The AI's answer" });
  await answer.fill("Sorry, no.");
  await page.getByRole("button", { name: "Make the format" }).click();
  await expect(page.getByText("There are no parts in this answer.")).toBeVisible();
  await answer.fill(
    "NAME: Field report\nPART: Results\nFILLED BY: MY DATA\nWRITE: A table.\nPART: Summary\nFILLED BY: AI\nWRITE: One paragraph.\nRULE: One page.",
  );
  await page.getByRole("button", { name: "Make the format" }).click();
  await expect(page.getByText("Check each part against the sample.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name of this format" })).toHaveValue("Field report");
  await expect(page.getByRole("radio", { name: "My own results, copied exactly" }).first()).toBeChecked();
  await page.getByRole("button", { name: "See how it will look" }).click();
  await page.getByRole("button", { name: "Save and use it" }).click();
  await expect(page).toHaveURL(/\/fill\//);
  await expect(page.getByRole("heading", { level: 1, name: "Field report" })).toBeVisible();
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

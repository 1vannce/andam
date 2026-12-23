import { expect, greeting, openFormat, openSettings, signIn, test } from "./fixtures";
import { CONTACT, OUTSIDER, WELCOME } from "./settings";

test("a signed-out visitor only sees the sign-in page", async ({ page }) => {
  for (const path of ["/", "/spaces", "/items", "/tasks", "/formats", "/settings", "/settings/details"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in");
  }
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("the privacy page opens without signing in, and nothing under it does", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Privacy: what Andam keeps" }).click();
  await expect(page).toHaveURL("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: CONTACT })).toHaveAttribute(
    "href",
    `mailto:${CONTACT}`,
  );
  await page.getByRole("link", { name: "Back to Andam" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/privacy/x");
  await expect(page).toHaveURL("/sign-in");
});

test("a problem report opens an email with only the page's name in it", async ({
  home: page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/settings/help");
  const write = page.getByRole("link", { name: "Write the email" });
  await expect(write).toHaveAttribute("href", new RegExp(`^mailto:${CONTACT}\\?subject=Problem%20in%20Andam&`));
  await page.getByLabel("Which page?").selectOption("Saved work");
  await expect(write).toHaveAttribute("href", /subject=Problem%20in%20Andam%3A%20Saved%20work&/);
  await page.getByRole("button", { name: "Copy the address" }).click();
  await expect(page.getByText("Address copied.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CONTACT);
});

test("an account off the list is signed out", async ({ page }) => {
  await signIn(page, OUTSIDER);
  await expect(page.getByRole("heading", { name: "Not open yet" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
});

test("the first sign-in shows the welcome, then the tour invite, once", async ({
  page,
  nextStudent,
}) => {
  await signIn(page, (await nextStudent()).email);
  await expect(page.getByRole("dialog", { name: WELCOME })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "New here?" })).toHaveCount(0);
  await page.getByRole("button", { name: "Open Andam" }).click();

  await expect(page.getByRole("dialog", { name: "New here?" })).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(greeting(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Your subjects" })).toBeVisible();

  await page.reload();
  await expect(greeting(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("signing out ends the session and removes what was typed", async ({ home: page }) => {
  await openFormat(page, /^Lab worksheet/);
  const details = page.getByLabel("What do you need made?");
  await details.fill("My private draft");
  await page.reload();
  await expect(details).toHaveValue("My private draft");

  await openSettings(page);
  await expect(page.getByText(/^student\d+@example\.com$/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  // Asked once, since the draft is lost.
  await page.getByRole("button", { name: "Yes, sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("My private draft");
  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
});

test("deleting the account asks for a word, then leaves nothing behind", async ({
  page,
  nextStudent,
}) => {
  const { id, email } = await nextStudent();
  await page.addInitScript((key) => localStorage.setItem(key, "1"), `andam:welcome-seen:${id}`);
  await signIn(page, email);
  await page.getByRole("button", { name: "Skip" }).click();
  await openSettings(page);
  await page.getByRole("link", { name: "Delete my account" }).click();
  const button = page.getByRole("button", { name: "Delete my account now" });
  const word = page.getByLabel("Type DELETE to confirm");

  await word.fill("no");
  await button.click();
  await expect(page.getByText("Type the word DELETE to confirm.")).toBeVisible();

  await word.fill("DELETE");
  await button.click();
  await expect(page).toHaveURL("/sign-in?deleted=1");
  await expect(page.getByText("Your account is deleted, with everything in it.")).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL("/sign-in");
});

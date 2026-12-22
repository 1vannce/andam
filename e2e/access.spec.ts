import { expect, greeting, openFormat, openSettings, signIn, test } from "./fixtures";
import { OUTSIDER, WELCOME } from "./settings";

test("a signed-out visitor only sees the sign-in page", async ({ page }) => {
  for (const path of ["/", "/spaces", "/items", "/tasks", "/formats", "/settings", "/settings/details"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in");
  }
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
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
  const details = page.getByLabel("What is the task?");
  await details.fill("My private draft");
  await page.reload();
  await expect(details).toHaveValue("My private draft");

  await openSettings(page);
  await expect(page.getByText(/^student\d+@example\.com$/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("My private draft");
  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
});

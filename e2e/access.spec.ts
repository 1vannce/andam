import { expect, greeting, openSettings, signIn, test } from "./fixtures";
import { OUTSIDER, WELCOME } from "./settings";

test("a signed-out visitor only sees the sign-in page", async ({ page }) => {
  for (const path of ["/", "/spaces", "/items", "/tasks", "/formats", "/settings"]) {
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

test("the first sign-in shows the welcome and the guide once", async ({ page, nextStudent }) => {
  await signIn(page, (await nextStudent()).email);
  await expect(page.getByRole("dialog", { name: WELCOME })).toBeVisible();
  await page.getByRole("button", { name: "Open Andam" }).click();

  await expect(page.getByRole("dialog", { name: "Pick a format" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Done" }).click();

  await expect(greeting(page)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Lab worksheet/ })).toBeVisible();

  await page.reload();
  await expect(greeting(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("signing out ends the session and removes what was typed", async ({ home: page }) => {
  await page.getByRole("link", { name: /^Lab worksheet/ }).click();
  const details = page.getByLabel("What is the task?");
  await details.fill("My private draft");
  await page.reload();
  await expect(details).toHaveValue("My private draft");

  await openSettings(page);
  await expect(page.getByText(/^Signed in as student\d+@example\.com$/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("My private draft");
  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
});

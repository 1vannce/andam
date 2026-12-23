import { expect, openFormat, openSettings, signIn, test } from "./fixtures";
import { INVITES } from "./settings";

test("a new person joins with a code, picks a course and gets its formats", async ({
  page,
  nextInvited,
}) => {
  const { email } = await nextInvited();
  // Typed on a phone: small letters, and no dash.
  await signIn(page, email, INVITES.any.toLowerCase().replace("-", " "));
  await expect(page).toHaveURL("/course");
  await expect(page.getByRole("heading", { name: "What course are you taking?" })).toBeVisible();

  await page.getByText("IT and computer science").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/formats");
  await expect(page.getByRole("link", { name: /^Networking lab/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Reviewer/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /ILAW/ })).toHaveCount(0);

  // The code is only for the first time.
  await openSettings(page);
  await expect(page.getByRole("link", { name: "Your course IT and computer science" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await signIn(page, email);
  await expect(page).toHaveURL("/");
});

test("a code for a course skips the picker, and Settings can change the course", async ({
  page,
  nextInvited,
}) => {
  await signIn(page, (await nextInvited()).email, INVITES.it);
  await expect(page).toHaveURL("/");
  await openFormat(page, /^Networking lab/);
  await expect(page.getByLabel("What do you need made?")).toBeVisible();

  await page.goto("/settings");
  const row = page.getByRole("link", { name: /^Your course/ });
  await row.click();
  await expect(page).toHaveURL("/course");
  await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL("/settings");
  await row.click();
  await expect(page.getByRole("radio", { name: "IT and computer science" })).toBeChecked();
  await page.getByText("Education").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/formats");
  await expect(page.getByRole("link", { name: /ILAW/ })).toBeVisible();
  // One of each, and the earlier course's formats stay.
  await expect(page.getByRole("link", { name: /^Networking lab/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Reviewer/ })).toHaveCount(1);
});

test("a starter format says to check it, on the list, to fill in and to edit", async ({
  page,
  nextInvited,
}) => {
  await signIn(page, (await nextInvited()).email, INVITES.any);
  await page.getByText("Accountancy").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/formats");
  await expect(page.getByRole("link", { name: /^Reviewer/ })).not.toContainText("Starter format");
  const card = page.getByRole("link", { name: /^Journal entry solutions/ });
  await expect(card).toContainText("Starter format");

  await card.click();
  const note = page.getByText("Starter format. Check it against your instructor's.");
  await expect(page.getByLabel("What do you need made?")).toBeVisible();
  await expect(note.filter({ visible: true })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").pop();
  await page.goto(`/formats/${id}`);
  await page.getByLabel("Name").fill("My entries");
  await page.getByRole("button", { name: "Save format" }).click();
  await expect(page.getByText("Saved. Prompts use it from now on.")).toBeVisible();
  await expect(note).toBeVisible();
});

test("someone whose course is not listed types it and gets the core formats", async ({
  page,
  nextInvited,
}) => {
  await signIn(page, (await nextInvited()).email, INVITES.any);
  await page.getByText("My course isn't here").click();
  await page.getByLabel("Name of your course").fill("Sample Course");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: /^Reviewer/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Networking lab/ })).toHaveCount(0);
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Your course Sample Course" })).toBeVisible();
});

test("a wrong or full code keeps the person out", async ({ page, nextInvited }) => {
  const { email } = await nextInvited();
  for (const code of ["WRONG-WRONG", INVITES.full]) {
    await signIn(page, email, code);
    await expect(page.getByRole("heading", { name: "Not open yet" })).toBeVisible();
    await expect(page.getByText("That invite code did not work.")).toBeVisible();
    await page.goto("/");
    await expect(page).toHaveURL("/sign-in");
  }
});

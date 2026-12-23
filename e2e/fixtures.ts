import { test as base, expect, type Page } from "@playwright/test";
import { tourKey, welcomeKey } from "../src/lib/device-store";
import { answerInvite, readTour, writeTour } from "../src/lib/tour";
import { AUTH_URL, FIRST_NAME } from "./settings";

export type Student = { id: string; email: string };

type Fixtures = {
  pageErrors: Error[];
  // Gives a person with starter data who has never signed in.
  nextStudent: () => Promise<Student>;
  // Gives a person who is not on the allowed list and has never signed in.
  nextInvited: () => Promise<Student>;
  // A page that is signed in as a new person and on Home, with the welcome message
  // closed and the page tours turned off.
  home: Page;
};

// Playwright calls the second argument `use`. ESLint takes that name for a React Hook.
export const test = base.extend<Fixtures>({
  // A script error on the page fails the test.
  pageErrors: [
    async ({ page }, provide) => {
      const errors: Error[] = [];
      page.on("pageerror", (error) => errors.push(error));
      await provide(errors);
      expect(errors, "errors in the page").toEqual([]);
    },
    { auto: true },
  ],
  nextStudent: async ({ request }, provide) => {
    await provide(async () => {
      const response = await request.post(`${AUTH_URL}/next-student`);
      expect(response.ok(), await response.text()).toBe(true);
      return response.json();
    });
  },
  nextInvited: async ({ request }, provide) => {
    await provide(async () => {
      const response = await request.post(`${AUTH_URL}/next-invited`);
      expect(response.ok(), await response.text()).toBe(true);
      return response.json();
    });
  },
  home: async ({ page, nextStudent }, provide) => {
    const { id, email } = await nextStudent();
    await page.addInitScript(
      (pairs) => {
        for (const [key, value] of pairs) localStorage.setItem(key, value);
      },
      [
        [welcomeKey(id), "1"],
        [tourKey(id), writeTour(answerInvite(readTour(null), false))],
      ],
    );
    await signIn(page, email);
    await expect(greeting(page)).toBeVisible();
    await provide(page);
  },
});

export { expect };

export const greeting = (page: Page) =>
  page.getByRole("heading", { level: 1, name: `Kumusta, ${FIRST_NAME}!` });

// Goes through the app's own sign-in. Only Google's page is replaced, so a run that
// would use the real Supabase stops here.
export async function signIn(page: Page, email: string, invite?: string) {
  await page.goto("/sign-in");
  if (invite) {
    await page.getByText("I have an invite code").click();
    await page.getByLabel("Invite code").fill(invite);
  }
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.waitForURL(`${AUTH_URL}/**`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Choose" }).click();
}

// The menu: at the bottom of a phone, on the side of a laptop.
export const menu = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true });

// From 768 px every page is in the menu. Below that, these are under More, and Settings
// opens from the gear beside the logo.
export const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768;
const UNDER_MORE = {
  Tasks: "/tasks",
  "Saved work": "/items",
};

export async function openFromMenu(page: Page, name: keyof typeof UNDER_MORE) {
  if (isWide(page)) return menu(page, name).click();
  // Found by place and address, since their names change with the language.
  const more = page.getByRole("navigation", { name: "Main" }).getByRole("button");
  // A tap before the page's script runs opens nothing, so it taps until the list is open.
  await expect(async () => {
    if ((await more.getAttribute("aria-expanded")) !== "true") await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
  }).toPass();
  await page.getByRole("dialog").locator(`a[href="${UNDER_MORE[name]}"]`).click();
}

// The gear is found by place and address, since its name changes with the language.
export const gear = (page: Page) =>
  page.getByRole("banner").locator(":scope > a[href='/settings']");
export const openSettings = (page: Page) =>
  (isWide(page) ? menu(page, "Settings") : gear(page)).click();

// Opens a format to fill in, from the Formats page. A fresh load, since pages visited
// before stay in the page, hidden.
export async function openFormat(page: Page, name: RegExp) {
  await page.goto("/formats");
  await formatCard(page, name).click();
}

// A format's own card. One opened before is a link in "Used lately" too.
export const formatCard = (page: Page, name: RegExp) =>
  page.locator('[data-tour="formats-list"] li').getByRole("link", { name });

// With a task typed: copies the prompt from "What you will send", then goes on to the place
// for the answer. Where copying is blocked, that place is still there.
export async function copyPrompt(page: Page) {
  await page.getByRole("button", { name: "Check and send" }).click();
  await page.getByRole("button", { name: "Copy text only" }).click();
  await page.getByRole("button", { name: "Paste the answer here" }).click();
  await expect(page.getByLabel("The answer")).toBeVisible();
}

// Opens the ways to download, unless they are open, and picks one.
export async function downloadAs(page: Page, kind: "Word" | "PDF") {
  const open = page.getByRole("button", { name: "Download", exact: true });
  if ((await open.getAttribute("aria-expanded")) !== "true") await open.click();
  await page.getByRole("button", { name: `Download ${kind} file` }).click();
}

// Signs out, past the question about text that is not saved, if it is asked.
export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const yes = page.getByRole("button", { name: "Yes, sign out" });
  await expect(async () => {
    if (await yes.isVisible()) await yes.click();
    await expect(page).toHaveURL("/sign-in", { timeout: 1000 });
  }).toPass();
}

// The study load's rows start folded. This opens them, to read or change their fields.
export async function openRows(page: Page) {
  const closed = page.locator("details:not([open]) > summary").filter({ hasText: "Change" });
  await expect(page.getByRole("button", { name: /^Set up \d/ })).toBeVisible({ timeout: 60_000 });
  while ((await closed.count()) > 0) await closed.first().click();
}

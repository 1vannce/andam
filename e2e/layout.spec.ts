import { expect, signIn, test } from "./fixtures";
import { WELCOME } from "./settings";

// Sets its own sizes, so it runs in one project only. See playwright.config.ts.

test("no screen scrolls sideways at any width", async ({ home: page }) => {
  const template = await page.getByRole("link", { name: /^Lab worksheet/ }).getAttribute("href");
  await page.goto("/spaces");
  const space = await page.getByRole("link", { name: "Sample Biology" }).getAttribute("href");

  const paths = ["/", template!, "/spaces", space!, "/items", "/tasks", "/formats", "/settings"];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("heading").filter({ visible: true }).first()).toBeVisible();
    // Every skeleton has gone, so the page has loaded.
    await expect(page.locator(".skeleton")).toHaveCount(0);
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(extra, `${path} at ${width} px`).toBeLessThanOrEqual(0);
    }
  }
});

test("a laptop shows a list and what was picked side by side", async ({ home: page }) => {
  const list = page.getByRole("link", { name: /^Lab worksheet/ });
  await list.click();
  const form = page.getByLabel("What is the task?");

  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(form).toBeVisible();
  await expect(list).toBeVisible();

  await page.setViewportSize({ width: 768, height: 800 });
  await expect(form).toBeVisible();
  await expect(list).toBeHidden();
});

test("reduced motion stops every effect", async ({ page, nextStudent }) => {
  // A skeleton's wait before it shows (skeleton-wait) is not motion, so it is not counted.
  const running = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((animation) => (animation as CSSAnimation).animationName !== "skeleton-wait")
          .length,
    );

  await page.goto("/sign-in");
  await expect.poll(running, "the effect shows without the setting").toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Andam" })).toBeVisible();
  expect(await running()).toBe(0);

  await signIn(page, (await nextStudent()).email);
  await expect(page.getByRole("dialog", { name: WELCOME })).toBeVisible();
  expect(await running()).toBe(0);
});

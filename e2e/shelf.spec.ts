import { expect, openFormat, test } from "./fixtures";

test("work tagged with an exam topic shows in the plan, and the best goes in a portfolio", async ({
  home: page,
}) => {
  await page.goto("/course");
  await page.getByRole("radio", { name: "Accountancy" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL("/formats");
  // Not given with the course.
  await expect(page.getByRole("link", { name: /^Audit memo/ })).toHaveCount(0);

  await openFormat(page, /^Simple notes/);
  await page.getByLabel("What is the task?").fill("Cash");
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await page.getByLabel("Title").fill("Cash notes");
  await page.getByLabel("The answer").fill("# Cash\n\nCash is an asset.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cash notes" })).toBeVisible();

  await page.locator("summary", { hasText: "Exam review and portfolio" }).click();
  await page.getByRole("checkbox", { name: "One of my best works" }).check();
  await page.getByRole("checkbox", { name: "Cash and other financial assets" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  await page.goto("/study");
  await page.getByRole("link", { name: /^Exam review and portfolio/ }).click();
  await expect(page.getByText(/^1 of \d+ topics have your work$/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Cash notes" })).toBeVisible();
  await page.getByRole("button", { name: "Add these to my formats" }).click();
  await expect(page.getByRole("link", { name: "Audit memo" })).toBeVisible();

  await page.getByRole("link", { name: "Make my portfolio" }).click();
  await page.getByRole("checkbox", { name: "Cash notes" }).check();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF file" }).click();
  expect((await download).suggestedFilename()).toBe("Portfolio.pdf");
});

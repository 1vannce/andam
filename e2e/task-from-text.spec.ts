import { expect, test } from "./fixtures";

test("a new task takes its date and subject from its words with a tap", async ({ home: page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 25, 10));
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  const title = page.getByRole("textbox", { name: "Task", exact: true });
  const due = page.getByLabel("Due date (optional)");
  const subject = page.getByLabel("Subject (optional)");
  const use = page.getByRole("button", { name: /^Use: / });

  await title.fill("Lab report");
  await expect(use).toHaveCount(0);
  await title.fill("Lab report Friday Sample Biology");
  await expect(use).toHaveText("Use: Lab report, due Fri, Jan 1, 2027, Sample Biology", { useInnerText: true });
  await use.click();
  await expect(title).toHaveValue("Lab report");
  await expect(title).toBeFocused();
  await expect(due).toHaveValue("2027-01-01");
  await expect(subject.locator("option:checked")).toHaveText("Sample Biology");
  await expect(use).toHaveCount(0);

  // What is picked is never replaced.
  await title.fill("Lab report Monday");
  await expect(use).toHaveCount(0);
  await title.fill("Lab report");
  await page.locator("form").getByRole("button", { name: "Add task" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Lab report" });
  await expect(row).toContainText("Due Fri, Jan 1, 2027");
  await expect(row).toContainText("Sample Biology");

  // A task that is there already gets no such button.
  await page.getByRole("button", { name: "Edit Lab report" }).click();
  await title.fill("Lab report Monday");
  await due.fill("");
  await expect(use).toHaveCount(0);
});

test("a new task is saved as it was typed without that tap", async ({ home: page }) => {
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  const title = page.getByRole("textbox", { name: "Task", exact: true });
  await title.fill("Lab report ugma");
  await expect(page.getByRole("button", { name: /^Use: Lab report, due / })).toBeVisible();
  await title.press("Enter");
  const row = page.getByRole("listitem").filter({ hasText: "Lab report ugma" });
  await expect(row).toBeVisible();
  await expect(row).not.toContainText("Due ");
});

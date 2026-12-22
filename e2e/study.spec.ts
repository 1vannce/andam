import type { Page } from "@playwright/test";
import { expect, openFormat, test } from "./fixtures";

async function save(page: Page, format: RegExp, title: string, answer: string) {
  await openFormat(page, format);
  await page.getByLabel("What is the task?").fill(title);
  await page.getByRole("button", { name: "Copy prompt" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("The answer").fill(answer);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

test("a typed quiz answer shows next to the answer key once checked", async ({ home: page }) => {
  await save(
    page,
    /^Quiz with answer key/,
    "Numbers quiz",
    "## Test items\n1. What is 2 - 7?\n2. How many meters are in a kilometer?\n3. What is half of one?\n\n## Answer key\n1. -5\n2. 1,000 m\n3. 0.5",
  );
  await page.getByLabel("What is 2 - 7?").fill("5");
  await page.getByLabel("How many meters are in a kilometer?").fill("1000m");
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText("You got 1 of 3.")).toBeVisible();

  const wrong = page.getByRole("group", { name: "1. What is 2 - 7?" });
  await expect(wrong.getByText("You typed: 5")).toBeVisible();
  await expect(wrong.getByText("Not quite. The answer is: -5")).toBeVisible();

  const right = page.getByRole("group", { name: "2. How many meters" });
  await expect(right.getByText("Right.")).toBeVisible();
  await expect(right.getByText("You typed: 1000m")).toBeVisible();
  await expect(right.getByText("The answer key: 1,000 m")).toBeVisible();

  const blank = page.getByRole("group", { name: "3. What is half of one?" });
  await expect(blank.getByText("Not quite. The answer is: 0.5")).toBeVisible();
  await expect(blank.getByText("You typed:")).toHaveCount(0);
});

test("the flashcard buttons fit the screen", async ({ home: page }) => {
  await save(
    page,
    /^Flashcards/,
    "Cell parts",
    "| Front | Back |\n|---|---|\n| Nucleus | Holds the DNA. |\n| Ribosome | Makes proteins. |",
  );
  const box = async (name: string) =>
    (await page.getByRole("button", { name, exact: true }).boundingBox())!;
  const flip = await box("Show answer");
  const previous = await box("Previous card");
  const next = await box("Next card");
  // Previous and Next are always side by side.
  expect(next.y).toBeCloseTo(previous.y, 0);
  expect(next.x).toBeGreaterThan(previous.x + previous.width);
  if (page.viewportSize()!.width < 640) {
    // The flip button is as wide as both, above them.
    expect(flip.width).toBeCloseTo(next.x + next.width - previous.x, 0);
    expect(previous.y).toBeGreaterThan(flip.y + flip.height);
    expect(next.width).toBeCloseTo(previous.width, 0);
  } else {
    expect(previous.y).toBeCloseTo(flip.y, 0);
  }

  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(page.getByText("Holds the DNA.")).toBeVisible();
  await page.getByRole("button", { name: "Next card" }).click();
  await expect(page.getByText("Card 2 of 2")).toBeVisible();
  await expect(page.getByText("Makes proteins.")).toHaveCount(0);
});

import type { Page } from "@playwright/test";
import { expect, openFormat, test } from "./fixtures";

async function save(page: Page, format: RegExp, title: string, answer: string, subject = "") {
  await openFormat(page, format);
  await page.getByLabel("Subject (optional)").selectOption(subject);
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

  // Each line is in the page in every language, so only the text that shows is read.
  const shows = async (name: string, texts: string[]) => {
    for (const text of texts) {
      await expect(page.getByRole("group", { name })).toContainText(text, { useInnerText: true });
    }
  };
  await shows("1. What is 2 - 7?", ["You typed: 5", "Not quite. The answer is: -5"]);
  await shows("2. How many meters", ["Right.", "You typed: 1000m", "The answer key: 1,000 m"]);
  await shows("3. What is half of one?", ["Not quite. The answer is: 0.5"]);
  await expect(page.getByRole("group", { name: "3. What is half of one?" })).not.toContainText(
    "You typed:",
  );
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

  // The saved table below has the same words.
  const cards = page.getByRole("region", { name: "Study the cards" });
  await cards.getByRole("button", { name: "Show answer" }).click();
  await expect(cards.getByText("Holds the DNA.")).toBeVisible();
  await cards.getByRole("button", { name: "Next card" }).click();
  await expect(cards.getByText("Ribosome")).toBeVisible();
  await expect(cards.getByText("Makes proteins.")).toHaveCount(0);
});

test("a saved quiz has the color of its subject, and gray without one", async ({ home: page }) => {
  const quiz = "## Test items\n1. What is 2 + 2?\n\n## Answer key\n1. 4";
  const card = (name: string) =>
    page.getByRole("link", { name: new RegExp(`^${name}`) }).locator(".colored-paper");
  const pick = async (color: string) => {
    await page.goto("/spaces");
    await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
    const saved = page.waitForResponse(
      (response) => response.request().method() === "POST" && response.ok(),
    );
    await page.locator("summary", { hasText: "Color" }).click();
    await page.locator("label", { hasText: color }).click();
    await saved;
  };
  await save(page, /^Quiz with answer key/, "Cells quiz", quiz, "Sample Biology");
  await save(page, /^Quiz with answer key/, "Loose quiz", quiz);

  await pick("Teal");
  for (const path of ["/study", "/items"]) {
    await page.goto(path);
    await expect(card("Cells quiz")).toHaveClass(/bg-paper-teal/);
    await expect(card("Loose quiz")).toHaveClass(/bg-paper-gray/);
  }
  await pick("No color");
  await page.goto("/study");
  await expect(card("Cells quiz")).toHaveClass(/bg-paper-gray/);
});

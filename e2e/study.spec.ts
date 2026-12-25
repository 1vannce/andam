import type { Page } from "@playwright/test";
import { copyPrompt, expect, openFormat, test } from "./fixtures";

async function save(page: Page, format: RegExp, title: string, answer: string, subject = "") {
  await openFormat(page, format);
  await page.getByLabel("Subject (optional)").selectOption(subject);
  await page.getByLabel("What do you need made?").fill(title);
  await copyPrompt(page);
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

test("Study with nothing saved still opens the quiz and flashcard formats", async ({
  home: page,
}) => {
  await page.goto("/study");
  await expect(page.getByText("Nothing to study yet")).toBeVisible();
  for (const [name, format] of [
    ["Make a quiz", "Quiz with answer key"],
    ["Make flashcards", "Flashcards"],
  ]) {
    await expect(page.getByRole("link", { name })).toHaveAttribute("href", /^\/fill\//);
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name: format })).toBeVisible();
    await page.goto("/study");
  }
});

test("Study groups notes, files and quizzes by subject, shows a few, and filters", async ({
  home: page,
}) => {
  const addNote = async (title: string, subject = "") => {
    await page.goto("/items/new");
    await expect(page.getByRole("button", { name: "Bold" })).toBeEnabled();
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Subject (optional)").selectOption(subject);
    await page.getByRole("textbox", { name: "Note", exact: true }).click();
    await page.keyboard.type("Plants make sugar.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  };
  await addNote("Cell note", "Sample Biology");
  await addNote("Loose note");
  const quiz = "## Test items\n1. What is 2 + 2?\n\n## Answer key\n1. 4";
  await save(page, /^Quiz with answer key/, "Cells quiz", quiz, "Sample Biology");
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.getByLabel("Add files").setInputFiles(
    [1, 2, 3, 4].map((i) => ({
      name: `Module ${i}.pdf`,
      mimeType: "application/pdf",
      buffer: Buffer.alloc(1000, "x"),
    })),
  );
  await expect(page.getByText("4 files added.")).toBeVisible();

  await page.goto("/study");
  const heading = (name: string) => page.getByRole("heading", { level: 2, name, exact: true });
  const group = (name: string) => page.locator("main section").filter({ has: heading(name) });
  const biology = group("Sample Biology");
  await expect(page.locator("main section h2")).toHaveText(["Study sets", "Sample Biology", "No subject"], {
    useInnerText: true,
  });
  await expect(group("No subject").getByRole("link")).toHaveCount(1);
  await expect(group("No subject").getByRole("link", { name: /^Loose note/ })).toBeVisible();
  await expect(biology.getByRole("link", { name: /^Cells quiz/ })).toContainText("1 item");
  const file = biology.getByRole("link", { name: /^Module 1\.pdf/ });
  await expect(file).toHaveAttribute("href", /^\/files\//);
  await expect(file).toHaveAttribute("target", "_blank");

  // Four of the five to read, the newest first, then the last one.
  await expect(biology.getByRole("link")).toHaveCount(5);
  await expect(biology.getByRole("link", { name: /^Cell note/ })).toHaveCount(0);
  await biology.getByRole("button", { name: "See all 5: To read, Sample Biology" }).click();
  await expect(biology.getByRole("link", { name: /^Cell note/ })).toBeFocused();
  await expect(biology.getByRole("link")).toHaveCount(6);
  await expect(biology.getByRole("button")).toHaveCount(0);

  const chips = page.getByRole("group", { name: "Show" });
  await chips.getByRole("button", { name: "No subject" }).click();
  await expect(heading("Sample Biology")).toHaveCount(0);
  await expect(heading("No subject")).toBeVisible();
  // Coming back shows every subject again.
  await page.getByRole("link", { name: /^Loose note/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Loose note" })).toBeVisible();
  await page.goBack();
  await expect(heading("Sample Biology")).toBeVisible();
  await expect(chips.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
});

test("the things in a study set move up and down, and stay there", async ({ home: page }) => {
  for (const title of ["First reviewer", "Second reviewer", "Third reviewer"]) {
    await save(page, /^Reviewer/, title, "## Terms\n\nA cell is small.");
  }
  await page.goto("/study/sets/new");
  await page.getByLabel("Name").fill("Order midterm");
  await page.getByRole("button", { name: "Make the study set" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Order midterm" })).toBeVisible();
  for (const title of ["First", "Second", "Third"]) {
    await page.getByRole("checkbox", { name: new RegExp(`^${title} reviewer`) }).check();
  }
  await page.getByRole("button", { name: "Add to the set (3)" }).click();

  const rows = page.locator("main section").getByRole("link", { name: /reviewer/ });
  const shows = async (names: string[]) => {
    await expect(rows).toHaveText(names.map((name) => new RegExp(`^${name} reviewer`)), {
      useInnerText: true,
    });
  };
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await shows(["First", "Second", "Third"]);
  await expect(button("Move First reviewer up")).toBeDisabled();
  await expect(button("Move Third reviewer down")).toBeDisabled();

  // Two quick taps are both saved, and the focus stays with the row.
  const saves: Promise<unknown>[] = [1, 2].map((nth) => {
    let seen = 0;
    return page.waitForResponse((response) => response.request().method() === "POST" && ++seen === nth);
  });
  await button("Move Third reviewer up").click();
  await expect(button("Move Third reviewer up")).toBeFocused();
  await button("Move Third reviewer up").click();
  await shows(["Third", "First", "Second"]);
  await expect(button("Move Third reviewer down")).toBeFocused();
  await Promise.all(saves);
  await page.reload();
  await shows(["Third", "First", "Second"]);

  // A move that cannot be saved goes back, and says so.
  await page.route(/\/study\/sets\//, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await button("Move Third reviewer down").click();
  await expect(page.getByText(/^That did not work/).filter({ visible: true })).toBeVisible();
  await shows(["Third", "First", "Second"]);

  // Two moves up to the top leave the focus on the other arrow, which is off where the row
  // goes back to. It stays with the row. The first save waits, so both taps happen first.
  let fail = () => {};
  const held = new Promise<void>((resolve) => (fail = resolve));
  await page.route(/\/study\/sets\//, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    await route.abort();
  });
  await button("Move Second reviewer up").click();
  await button("Move Second reviewer up").click();
  await expect(button("Move Second reviewer down")).toBeFocused();
  fail();
  await shows(["Third", "First", "Second"]);
  await expect(button("Move Second reviewer up")).toBeFocused();
  await page.unrouteAll({ behavior: "wait" });

  // A page left open does not overwrite an order set later somewhere else.
  const phone = await page.context().newPage();
  await phone.goto(page.url());
  // It ends up last, so the arrow that will have the focus here is off there.
  await phone.waitForLoadState("networkidle");
  const there = phone.getByRole("button", { name: "Move First reviewer down", exact: true });
  const kept = phone.waitForResponse((response) => response.request().method() === "POST");
  await there.click();
  await kept;
  await phone.close();
  await button("Move First reviewer up").click();
  await expect(
    page.getByText("The order was changed somewhere else.", { exact: false }).filter({ visible: true }),
  ).toBeVisible();
  await shows(["Third", "Second", "First"]);
  await expect(button("Move First reviewer up")).toBeFocused();
  await page.reload();
  await shows(["Third", "Second", "First"]);

  // The next move starts from what shows now, and is saved.
  const again = page.waitForResponse((response) => response.request().method() === "POST");
  await button("Move First reviewer up").click();
  await again;
  await page.reload();
  await shows(["Third", "First", "Second"]);
});

test("things in a study set move only among their own kind", async ({ home: page }) => {
  await save(page, /^Quiz/, "First quiz", "1. Is water wet?\n\n## Answer key\n\n1. Yes");
  await save(page, /^Quiz/, "Second quiz", "1. Is ice cold?\n\n## Answer key\n\n1. Yes");
  await save(page, /^Flashcards/, "Some cards", "Q: What is a cell?\nA: The unit of life");
  await page.goto("/study/sets/new");
  await page.getByLabel("Name").fill("Mixed midterm");
  await page.getByRole("button", { name: "Make the study set" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mixed midterm" })).toBeVisible();
  for (const title of ["First quiz", "Second quiz"]) {
    await page.getByRole("checkbox", { name: new RegExp(`^${title}`) }).check();
  }
  await page.getByRole("button", { name: "Add to the set (2)" }).click();
  const rows = page.locator("main section").getByRole("link", { name: /quiz|cards/ });
  const shows = (names: string[]) =>
    expect(rows).toHaveText(names.map((name) => new RegExp(`^${name}`)), { useInnerText: true });
  await shows(["First quiz", "Second quiz"]);
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await page.getByRole("button", { name: "Move Second quiz up", exact: true }).click();
  await shows(["Second quiz", "First quiz"]);
  await saved;

  // Added after a move, with no reload: flashcards still come before quizzes.
  const add = page.locator("summary", { hasText: "Add notes, files and practice" });
  const cards = page.getByRole("checkbox", { name: /^Some cards/ });
  if (!(await cards.isVisible())) await add.click();
  await cards.check();
  await page.getByRole("button", { name: "Add to the set (1)" }).click();
  await shows(["Some cards", "Second quiz", "First quiz"]);
  await expect(page.getByRole("button", { name: /^Move Some cards/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Move Second quiz up", exact: true })).toBeDisabled();
  await page.reload();
  await shows(["Some cards", "Second quiz", "First quiz"]);
});

test("a study set holds notes and practice, and is gone through one at a time", async ({
  home: page,
}) => {
  await save(page, /^Reviewer/, "Cells reviewer", "## Terms\n\nThe cell wall protects a plant cell.");
  await save(
    page,
    /^Quiz with answer key/,
    "Cells quiz",
    "## Test items\n1. What protects a plant cell?\n\n## Answer key\n1. The cell wall",
  );

  await page.goto("/study");
  await page.getByRole("link", { name: "New study set" }).click();
  await page.getByLabel("Name").fill("Biology midterm");
  // Six weeks from the browser's today, so the day never passes. The page names the year
  // only when it is not this one.
  const exam = await page.evaluate(() => {
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 42);
    const two = (part: number) => String(part).padStart(2, "0");
    return {
      value: `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`,
      shown: day.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: day.getFullYear() === now.getFullYear() ? undefined : "numeric",
      }),
    };
  });
  await page.getByLabel("Day of the exam (optional)").fill(exam.value);
  await page.getByRole("button", { name: "Make the study set" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Biology midterm" })).toBeVisible();
  await expect(
    page.getByText(`Exam: ${exam.shown} · 42 days left`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

  // An empty set shows what can go in it.
  await page.getByRole("checkbox", { name: /^Cells quiz/ }).check();
  await page.getByRole("checkbox", { name: /^Cells reviewer/ }).check();
  await page.getByRole("button", { name: "Add to the set (2)" }).click();
  await expect(page.getByRole("heading", { name: "To practice" })).toBeVisible();
  await page.getByRole("link", { name: "Start studying" }).click();

  // What to read comes first, then the quiz.
  await expect(page.getByRole("heading", { level: 1, name: "Cells reviewer" })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cells quiz" })).toBeVisible();
  await page.getByLabel("What protects a plant cell?").fill("The cell wall");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByLabel("What protects a plant cell?")).toHaveValue("The cell wall");
  // A visit later starts where the last one stopped.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Cells quiz" })).toBeVisible();
  await page.getByRole("link", { name: "Done" }).click();

  // All of it in one prompt, on "What you will send".
  await page.getByRole("link", { name: "Send all of this to my AI chat" }).click();
  await expect(page.getByRole("heading", { name: "What you will send" })).toBeVisible();
  await page.getByText("Cells reviewer").filter({ visible: true }).last().click();
  await expect(page.getByText(/The cell wall protects a plant cell/).filter({ visible: true }).first()).toBeVisible();
  // The set has no files, so the task speaks of none.
  await expect(
    page
      .getByText("Help me study for Biology midterm. Use my notes.", { exact: true })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  // A note that does not load leaves the form open, with the reason.
  await page.goto("/study");
  await page.getByRole("link", { name: /^Biology midterm/ }).click();
  await expect(page.getByRole("link", { name: "Send all of this to my AI chat" })).toBeVisible();
  await page.route(/\/fill\//, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.getByRole("link", { name: "Send all of this to my AI chat" }).click();
  await expect(page.getByText(/did not load/).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What you will send" })).toHaveCount(0);
  await page.unroute(/\/fill\//);

  // Not again after a reload, which a phone does when coming back from another app.
  await page.reload();
  await expect(page.getByLabel("What do you need made?")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What you will send" })).toHaveCount(0);

  // Taken out and deleted, the things themselves stay.
  await page.goto("/study");
  await expect(page.getByRole("link", { name: /^Biology midterm/ })).toBeVisible();
  await page.getByRole("link", { name: /^Biology midterm/ }).click();
  await page.getByRole("button", { name: /Cells quiz/ }).click();
  await expect(page.getByRole("heading", { name: "To practice" })).toHaveCount(0);
  await page.goto("/study");
  await expect(page.getByRole("link", { name: /^Cells quiz/ })).toBeVisible();
});

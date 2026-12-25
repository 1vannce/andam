import type { Page } from "@playwright/test";
import { THEMES } from "../src/lib/choices";
import { copyPrompt, expect, formatCard, openFormat, signIn, test, openRows } from "./fixtures";
import { WELCOME } from "./settings";

// Sets its own sizes, so it runs in one project only. See playwright.config.ts.

// Long words with no place to break, as a pasted link or a code can be.
const LONG_TITLE = "Photosynthesisandcellularrespirationnotesforthemidterm";
const LONG_ROOM = "LaboratoryBuildingRoom301A";

// What a phone shows with real use: saved work, class times on Home, and long words.
// Returns the address of the saved work with the long title.
async function fillIn(page: Page): Promise<string> {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await page.locator("summary", { hasText: "Class times" }).click();
  await page.getByRole("textbox", { name: "Days" }).fill("Daily");
  await page.getByRole("textbox", { name: "Time" }).fill("7:30-9:00 AM");
  await page.getByRole("textbox", { name: "Room" }).fill(LONG_ROOM);
  await page.getByRole("button", { name: "Save class times" }).click();
  await expect(page.getByText("Class times saved.")).toBeVisible();

  // A format of her own with a long name, for the list of formats.
  await page.goto("/formats/new/empty");
  await page.getByRole("textbox", { name: "Name of this format" }).fill(`${LONG_TITLE}format`);
  await page.getByRole("textbox", { name: "Heading on your paper" }).fill(LONG_TITLE);
  await page.getByRole("textbox", { name: "What should the AI write here?" }).fill("Write the notes.");
  await page.getByRole("button", { name: "See how it will look" }).click();
  await expect(page.getByRole("heading", { name: "Check your format" })).toBeVisible();
  // The check has no address of its own, so it is measured here.
  const screen = page.viewportSize()!;
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    expect(await sideways(page), `the check of a format at ${width}`).toEqual([]);
  }
  await page.setViewportSize(screen);
  await page.getByRole("button", { name: "Save and use it" }).click();
  await expect(page).toHaveURL(/\/fill\//);

  // A note with a long word, not saved, so it waits in the box for a new one.
  await page.goto("/items/new");
  await expect(page.getByRole("button", { name: "Bold" })).toBeEnabled();
  await page.getByRole("textbox", { name: "Note", exact: true }).click();
  await page.keyboard.type(`- ${LONG_TITLE}${LONG_TITLE}`);

  // Flashcards, so the Study page has something on it. The long title is saved last.
  const saves = [
    { format: /^Flashcards/, title: `${LONG_TITLE}cards` },
    { format: /^Simple notes/, title: "Cells" },
    { format: /^Simple notes/, title: LONG_TITLE },
  ];
  for (const { format, title } of saves) {
    await openFormat(page, format);
    await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
    await page.getByLabel("What do you need made?").fill("Cells and energy");
    await copyPrompt(page);
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("The answer").fill(`# ${title}\n\nChloroplastsandmitochondriaworktogether.`);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    // Two tests save all this at the same time, so a slow computer gets longer.
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 15_000 });
  }
  const work = new URL(page.url()).pathname;

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("textbox", { name: "Task", exact: true }).fill(`Finish ${LONG_TITLE}`);
  await page.getByLabel("Due date (optional)").fill("2020-01-15");
  await page.getByLabel("Subject (optional)").selectOption("Sample Biology");
  await page.locator("form").getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText(`Finish ${LONG_TITLE}`)).toBeVisible();
  return work;
}

// Whether the page, or a box inside it such as the list beside a picked item, scrolls
// sideways.
const sideways = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push("the page");
    for (const box of document.body.querySelectorAll<HTMLElement>("*")) {
      const { overflowX } = getComputedStyle(box);
      if (overflowX !== "auto" && overflowX !== "scroll") continue;
      if (box.scrollWidth <= box.clientWidth + 1 || box.offsetParent === null) continue;
      // The chips on Formats scroll on a phone. Their own test is below.
      if (innerWidth < 768 && box.matches("[data-chip-row]")) continue;
      // Name the last part that sticks out, so a failure says what to fix. Tables and
      // formulas may scroll inside their own box, as they are meant to.
      const edge = box.getBoundingClientRect().left + box.clientWidth;
      const out = [...box.querySelectorAll<HTMLElement>("*")]
        .filter((part) => part.getBoundingClientRect().right > edge + 1)
        .filter((part) => !part.closest("table, mjx-container"))
        .at(-1);
      if (!out) continue;
      const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80);
      found.push(`${name(box)} > ${name(out)}`);
    }
    return found;
  });

// Boxes that scroll up and down inside the page, next to the page's own scrollbar. A
// text box may, and the side menu on a very short screen.
const innerScrolls = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main *")]
      .filter((box) => box.tagName !== "TEXTAREA" && box.offsetParent !== null)
      .filter((box) => ["auto", "scroll"].includes(getComputedStyle(box).overflowY))
      .filter((box) => box.scrollHeight > box.clientHeight + 1)
      .map((box) => `${box.tagName.toLowerCase()}.${box.className}`.slice(0, 80)),
  );

const WIDTHS = [360, 375, 768, 1024, 1440];

// Opens each screen, with long words and real use on it, and measures it.
async function eachScreen(page: Page, measure: (name: string) => Promise<void>) {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const work = await fillIn(page);
  await page.goto("/formats");
  const template = await formatCard(page, /^Lab worksheet/).getAttribute("href");
  const format = template!.replace("/fill/", "/formats/");
  await page.goto("/spaces");
  const space = await page
    .getByRole("link", { name: "Sample Biology", exact: true })
    .getAttribute("href");

  const paths = [
    "/",
    template!,
    format,
    "/spaces",
    space!,
    `/items/download?space=${space!.split("/").pop()}`,
    "/items",
    "/items/new",
    work,
    "/tasks",
    "/formats",
    "/formats/new",
    "/formats/new/copy",
    "/formats/new/empty",
    "/formats/share",
    "/formats/join",
    "/formats/sample",
    "/study",
    "/study/sets/new",
    "/shelf",
    "/items/download?best=1",
    "/settings",
    "/settings/details",
    "/settings/look",
    "/settings/language",
    "/settings/help",
    "/settings/delete",
    "/privacy",
  ];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("heading").filter({ visible: true }).first()).toBeVisible();
    // Every skeleton has gone, so the page has loaded.
    await expect(page.locator(".skeleton")).toHaveCount(0);
    // The saved details in closed groups are measured too.
    if (path === "/settings/details" || path === space) {
      await page.locator("details:has(textarea, input) > summary").evaluateAll((summaries) => {
        for (const summary of summaries) summary.parentElement!.setAttribute("open", "");
      });
    }
    await measure(path);
    if (path === "/items/new") {
      await page.getByRole("button", { name: "Full screen" }).click();
      await expect(page.getByRole("button", { name: "Exit full screen" })).toBeVisible();
      await measure("a note in full screen");
    }
  }

  // The screen before sending has no address of its own, and a bar that stays at the top.
  await openFormat(page, /^Simple notes/);
  await page.getByLabel("What do you need made?").fill("Cells and energy");
  await page.getByRole("button", { name: "Check and send" }).click();
  await expect(page.getByRole("heading", { name: "What you will send" })).toBeVisible();
  await measure("what you will send");

  // A study set with two notes, so its rows have the buttons that move them.
  await page.goto("/study/sets/new");
  await page.getByLabel("Name").fill(`${LONG_TITLE}set`);
  await page.getByRole("button", { name: "Make the study set" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${LONG_TITLE}set` })).toBeVisible();
  for (const title of [/^Cells/, new RegExp(`^${LONG_TITLE}(?!cards)`)]) {
    await page.getByRole("checkbox", { name: title }).check();
  }
  await page.getByRole("button", { name: "Add to the set (2)" }).click();
  await expect(page.getByRole("button", { name: "Move Cells", exact: false }).first()).toBeVisible();
  await measure("a study set");

  // The study load's rows to check, read from a pasted list, since a file needs Storage.
  await page.goto("/spaces/study-load");
  // The file box turns on once the page's script runs, so the pasted list is read there.
  await expect(page.getByLabel("Study load (PDF or photos)")).toBeEnabled();
  await page.getByText("Or paste the subject list").click();
  await page
    .getByRole("textbox", { name: /^One subject a line/ })
    .fill(`IT 316 Signal Routing 3 MW 7:30-9:00 AM ${LONG_ROOM}`);
  await page.getByRole("button", { name: "Read the list" }).click();
  await openRows(page);
  await expect(page.getByRole("textbox", { name: "Subject name" })).toHaveValue(
    "Signal Routing",
  );
  await measure("study load rows");
}

test("no screen scrolls sideways at any width", async ({ home: page }) => {
  test.setTimeout(180_000);
  await eachScreen(page, async (name) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect.soft(await sideways(page), `${name} at ${width} px`).toEqual([]);
    }
  });
});

// Words that end past the side of the screen, or past the button, link, bar or box that holds
// them. A description cut short on purpose, with dots, may be longer than what shows.
const cutWords = (page: Page) =>
  page.evaluate(() => {
    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      const parent = text.parentElement!;
      if (!text.textContent!.trim() || !parent.checkVisibility({ visibilityProperty: true })) continue;
      // For screen readers only, or meant to scroll inside its own box.
      if (parent.closest(".sr-only, option, table, mjx-container, [data-chip-row]")) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      // A short word on two lines means its box is squeezed. An address may break anywhere.
      for (const word of text.textContent!.matchAll(/(?<![\p{L}@.])\p{L}{2,10}(?![\p{L}@]|\.\p{L})/gu)) {
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        const lines = new Set([...range.getClientRects()].map((line) => Math.round(line.top)));
        if (lines.size > 1) found.add(`"${word[0]}" is split in ${parent.tagName}.${parent.className} in ${parent.parentElement!.className}`.slice(0, 200));
      }
      const short = parent.closest("[class*=line-clamp], .truncate");
      const says = `"${text.textContent!.trim().slice(0, 40)}" past`;
      if (left < -1 || right > innerWidth + 1) found.add(`${says} the screen`);
      for (let box: HTMLElement | null = parent; box && box !== document.body; box = box.parentElement) {
        const { overflowX, display, position } = getComputedStyle(box);
        const bar = position === "sticky" || position === "fixed";
        const holds = display !== "inline" && (bar || box.matches("button, a, summary"));
        if (!holds && overflowX !== "hidden" && overflowX !== "clip") continue;
        const edge = box.getBoundingClientRect();
        const wide = left < edge.left - 1 || right > edge.right + 1;
        const tall = holds && !short && (top < edge.top - 1 || bottom > edge.bottom + 1);
        if (!wide && !tall) continue;
        found.add(`${says} ${box.tagName.toLowerCase()}.${box.className}`.slice(0, 160));
      }
    }
    return [...found];
  });

// A browser that shows everything twice as big has room for half as much, so a screen of
// 360 px is laid out as one of 180 px.
test("at 200% zoom no words are cut off and no screen scrolls sideways", async ({ home: page }) => {
  test.setTimeout(180_000);
  await eachScreen(page, async (name) => {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width: Math.floor(width / 2), height: 400 });
      expect.soft(await sideways(page), `${name} at ${width} px`).toEqual([]);
      expect.soft(await cutWords(page), `words of ${name} at ${width} px`).toEqual([]);
    }
  });
});

test("the chips on Formats are one row that scrolls on a phone, and wrap from 768 px", async ({
  home: page,
}) => {
  await page.goto("/formats");
  const row = page.locator("[data-chip-row]");
  const chips = row.getByRole("button");
  await expect(chips.nth(2)).toBeVisible();
  const measure = () =>
    row.evaluate((box) => {
      const all = [...box.querySelectorAll("button")].map((chip) => chip.getBoundingClientRect());
      return {
        rows: new Set(all.map(({ top }) => Math.round(top))).size,
        // A chip that starts on the screen and ends past it.
        cut: all.some(({ left, right }) => left < innerWidth - 16 && right > innerWidth + 16),
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
  for (const language of ["en", "ceb", "tl"] as const) {
    await page.evaluate((value) => window.setLanguage(value), language);
    for (const width of [320, 360, 375, 393, 412, 430]) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(measure, `${language} at ${width} px`)
        .toEqual({ rows: 1, cut: true, page: 0 });
    }
  }
  await page.evaluate(() => window.setLanguage("en"));

  // The message for a search that finds nothing keeps its distance from the row.
  await page.getByRole("searchbox").fill("zzzz");
  const message = page.getByRole("status").filter({ hasText: "zzzz" });
  await expect(message).toBeVisible();
  const below = (await row.boundingBox())!;
  expect((await message.boundingBox())!.y - below.y - below.height).toBeGreaterThanOrEqual(8);
  await page.getByRole("searchbox").fill("");

  // By keyboard, each chip comes into view with room for its focus ring.
  await page.setViewportSize({ width: 375, height: 800 });
  const ringFits = () =>
    page.evaluate(() => {
      const chip = document.activeElement!.getBoundingClientRect();
      const box = document.activeElement!.parentElement!.getBoundingClientRect();
      const ring = 3;
      return (
        chip.left >= box.left + ring &&
        chip.right <= box.right - ring &&
        chip.top >= box.top + ring &&
        chip.bottom <= box.bottom - ring
      );
    });
  const count = await chips.count();
  await chips.first().focus();
  for (let i = 1; i < count; i++) {
    await page.keyboard.press("Tab");
    await expect(chips.nth(i)).toBeFocused();
    await expect.poll(ringFits, `chip ${i + 1} by Tab`).toBe(true);
  }
  for (let i = count - 2; i >= 0; i--) {
    await page.keyboard.press("Shift+Tab");
    await expect(chips.nth(i)).toBeFocused();
    await expect.poll(ringFits, `chip ${i + 1} by Shift+Tab`).toBe(true);
  }

  await page.setViewportSize({ width: 768, height: 800 });
  expect((await measure()).rows).toBeGreaterThan(1);
  await expect(row).toHaveCSS("overflow-x", "visible");
});

test("every list has one scrollbar on a laptop", async ({ home: page }) => {
  // Enough subjects to fill more than the screen.
  await page.goto("/spaces");
  // The name box stays open, so its own button adds each one.
  await page.getByRole("button", { name: "Add a subject" }).click();
  for (let i = 1; i <= 10; i++) {
    await page.getByLabel("Name of the new subject").fill(`Extra subject ${i}`);
    await page.getByRole("button", { name: "Add a subject" }).click();
    await expect(page.getByRole("link", { name: `Extra subject ${i}`, exact: true })).toBeVisible();
  }
  await page.setViewportSize({ width: 1440, height: 500 });
  expect(await innerScrolls(page)).toEqual([]);
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
  expect(await innerScrolls(page)).toEqual([]);
  for (const path of ["/", "/formats", "/items", "/tasks"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    expect(await innerScrolls(page), path).toEqual([]);
  }
});

test("in high contrast, the main button and subject cards have an edge", async ({ home: page }) => {
  // Windows high contrast drops every fill, so only a border shows where they end.
  await page.goto("/spaces");
  const parts = [
    page.getByRole("button", { name: "Add a subject" }),
    page.getByRole("listitem").filter({ hasText: "Sample Biology" }),
  ];
  const border = "border-top-width";
  for (const part of parts) await expect(part).toHaveCSS(border, "0px");
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  for (const part of parts) await expect(part).toHaveCSS(border, "1px");
  await expect(parts[1].locator(".subject-chip > svg")).toHaveCSS("color", "rgb(255, 255, 255)");

  // The character's card and its button have an edge. In the week strip, today's words are
  // not covered by the box the system draws behind text.
  await page.goto("/tasks");
  await expect(page.locator(".buddy-card")).toHaveCSS(border, "1px");
  await expect(page.locator(".buddy-card").getByRole("button")).toHaveCSS(border, "1px");
  await page.goto("/");
  await expect(page.locator('.week-day[aria-current="date"]')).toHaveCSS("forced-color-adjust", "none");
  // Only today and the picked day have an edge that shows on the black page.
  await expect(page.locator('.week-day:not([aria-current="date"])').first()).toHaveCSS(
    "border-top-color",
    "rgb(0, 0, 0)",
  );
});

test("with more contrast, side text and lines are stronger in every look", async ({ home: page }) => {
  // The ink of each look, drawn as pixels, so any way to write a color can be compared.
  const colors = () =>
    page.evaluate(() => {
      const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const style = getComputedStyle(document.documentElement);
      const light = (name: string) => {
        const probe = document.body.appendChild(document.createElement("i"));
        probe.style.color = `var(${name})`;
        pen.fillStyle = getComputedStyle(probe).color;
        probe.remove();
        pen.fillRect(0, 0, 1, 1);
        const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
        return r + g + b;
      };
      const page = light("--background");
      return {
        scheme: style.colorScheme,
        gaps: ["--muted-foreground", "--input", "--border"].map((name) => Math.abs(light(name) - page)),
      };
    });
  for (const look of THEMES.flatMap((theme) => [`${theme}.light`, `${theme}.dark`])) {
    await page.emulateMedia({ contrast: "no-preference" });
    await page.evaluate((value) => window.setLook(value), look);
    const before = await colors();
    expect(before.scheme, look).toBe(look.split(".")[1]);
    await page.emulateMedia({ contrast: "more" });
    const after = await colors();
    for (const [i, gap] of after.gaps.entries()) expect(gap, look).toBeGreaterThan(before.gaps[i]);
  }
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

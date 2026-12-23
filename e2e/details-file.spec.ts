import type { Page } from "@playwright/test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { expect, menu, openSettings, test, openRows } from "./fixtures";

// Made-up documents only.
const LOAD = [
  "CERTIFICATE OF REGISTRATION",
  "Student No.: 2020-98765     Name: SAMPLE, PERSON A.",
  "Program: BS Samples     Year & Section: BSIT 3-1",
  "First Semester, A.Y. 2026-2027",
  "Subject Code     Description     Units     Days     Time     Room",
  "IT 316     Signal Routing     3     MW     7:30-9:00 AM     NGE 301",
  "GE 101     Understanding the Self     3     TTh     10:30-12:00 PM     RM 204",
  "Tuition Fee     43,210.00",
];
const PLAN = [
  "Sample College",
  "SEMI-DETAILED LESSON PLAN",
  "Name: Someone Else     Section: 10-A",
  "Subject: Biology     Teacher: Sample Teacher",
  "A private sentence in the body.",
];

async function pdf(lines: string[]) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  lines.forEach((line, i) => page.drawText(line, { x: 30, y: 740 - i * 24, size: 10, font }));
  return {
    name: "file.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}

// Everything the page sends, to see that a file's private parts stay on the device.
function watchSent(page: Page) {
  const sent: string[] = [];
  page.on("request", (request) => {
    sent.push(request.url(), request.postDataBuffer()?.toString("latin1") ?? "");
  });
  return () => sent.join("\n");
}

const tick = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true });
const box = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

test("a study load fills Settings after a check, and a subject takes an old plan", async ({
  home: page,
}) => {
  const sent = watchSent(page);
  await openSettings(page);
  await page.getByRole("link", { name: /^My details/ }).click();
  await box(page, "Semester").fill("2nd Semester");
  await box(page, "Program").fill("My own words");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  const file = page.getByLabel("Fill these from a file");
  await expect(file).toBeEnabled();
  await file.setInputFiles(await pdf(LOAD));
  await expect(box(page, "New value for Name")).toHaveValue("SAMPLE, PERSON A.", {
    timeout: 20_000,
  });
  // Empty details and a new semester start ticked. Other filled ones do not.
  await expect(tick(page, "Name")).toBeChecked();
  await expect(tick(page, "Semester")).toBeChecked();
  await expect(tick(page, "Program")).not.toBeChecked();
  await expect(page.getByText("Saved now: My own words")).toBeVisible();
  await tick(page, "Name").uncheck();
  await page.getByRole("button", { name: "Save 3 details" }).click();
  await expect(box(page, "Semester")).toHaveValue("1st Semester");
  await expect(box(page, "Section")).toHaveValue("BSIT 3-1");
  await expect(box(page, "School year")).toHaveValue("2026-2027");
  await expect(box(page, "Program")).toHaveValue("My own words");
  await expect(box(page, "Name")).toHaveValue("");

  await test.step("in Settings, what changes per subject is only listed", async () => {
    await file.setInputFiles(await pdf(PLAN));
    await expect(page.getByText("Add these on the subject's page")).toBeVisible();
    await expect(page.getByText("Teacher: Sample Teacher")).toBeVisible();
    await expect(tick(page, "Teacher")).toHaveCount(0);
    // The top lines are a guess.
    await expect(box(page, "New value for Letterhead")).toHaveValue("Sample College");
    await expect(tick(page, "Letterhead")).not.toBeChecked();
    await page.getByRole("button", { name: "Close without saving" }).click();
  });

  await test.step("a subject's page fills that subject", async () => {
    await menu(page, "Subjects").click();
    await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
    await page.locator("summary", { hasText: "My details" }).click();
    const here = page.getByLabel("Fill these from a file").filter({ visible: true });
    await expect(here).toBeEnabled();
    await here.setInputFiles(await pdf(PLAN));
    await expect(tick(page, "Teacher")).toBeChecked();
    await expect(tick(page, "Section")).not.toBeChecked();
    await expect(page.getByText("Settings: BSIT 3-1")).toBeVisible();
    await tick(page, "Name").uncheck();
    await page.getByRole("button", { name: "Save 2 details" }).click();
    await expect(box(page, "Teacher")).toHaveValue("Sample Teacher");
    await expect(box(page, "Subject")).toHaveValue("Biology");
  });

  for (const secret of ["98765", "43,210", "PERSON", "Someone Else", "private sentence", "%PDF"]) {
    expect(sent(), secret).not.toContain(secret);
  }
});

test("a file that could be anything asks what it is", async ({ home: page }) => {
  await openSettings(page);
  await page.getByRole("link", { name: /^My details/ }).click();
  const file = page.getByLabel("Fill these from a file");
  await expect(file).toBeEnabled();
  await file.setInputFiles(await pdf(["Just some text", "and more of it"]));
  await page.getByRole("button", { name: "An old worksheet or lesson plan" }).click({
    timeout: 20_000,
  });
  await expect(page.getByText("Nothing new was found")).toBeVisible();
});

test("a file read after leaving the page is not shown when coming back", async ({ home: page }) => {
  await openSettings(page);
  await page.getByRole("link", { name: /^My details/ }).click();
  const file = page.getByLabel("Fill these from a file");
  await expect(file).toBeEnabled();
  // Holds back only the code that finds the details, as a slow connection would.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let waiting = false;
  await page.route("**/_next/static/chunks/**", async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes("department of education|campus")) {
      waiting = true;
      await held;
    }
    await route.fulfill({ response });
  });
  await file.setInputFiles(await pdf(LOAD));
  await expect.poll(() => waiting, { timeout: 20_000 }).toBe(true);
  await menu(page, "Subjects").click();
  await expect(page.getByRole("heading", { level: 1, name: "Subjects" })).toBeVisible();
  const arrived = page.waitForEvent("requestfinished");
  release();
  await arrived;
  // Nothing is held back from here, so no request is still in the route when the test ends.
  await page.unrouteAll({ behavior: "wait" });
  await page.waitForTimeout(500);
  await openSettings(page);
  await page.getByRole("link", { name: /^My details/ }).click();
  await expect(file).toBeEnabled();
  await expect(box(page, "New value for Name")).toHaveCount(0);

  // Reading it again, and staying, does show it.
  await file.setInputFiles(await pdf(LOAD));
  await expect(box(page, "New value for Name")).toBeVisible({ timeout: 20_000 });
});

test("one study load sets up the subjects and the saved details", async ({ home: page }) => {
  const sent = watchSent(page);
  await page.goto("/spaces/study-load");
  const file = page.getByLabel("Study load (PDF or photos)");
  await expect(file).toBeEnabled();
  await file.setInputFiles(await pdf(LOAD));
  await page.getByRole("button", { name: "Set up 2 subjects" }).click({ timeout: 20_000 });
  await expect(page.getByText("2 subjects are set up.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Also fill My details" })).toBeVisible();
  await page.getByRole("button", { name: "Save 5 details" }).click();
  await expect(page.getByText("Your details are saved in Settings.")).toBeVisible();
  await page.goto("/settings/details");
  await expect(box(page, "Name")).toHaveValue("SAMPLE, PERSON A.");
  for (const secret of ["98765", "43,210", "CERTIFICATE", "%PDF"]) {
    expect(sent(), secret).not.toContain(secret);
  }
});

// A made-up study load as a phone would see it: tilted, in uneven light, on a table.
async function photo(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [2400, 2000];
    const draw = canvas.getContext("2d")!;
    draw.fillStyle = "#b9a88f";
    draw.fillRect(0, 0, 2400, 2000);
    draw.translate(1200, 1000);
    draw.rotate((2.5 * Math.PI) / 180);
    draw.translate(-1200, -1000);
    draw.fillStyle = "#f6f5f1";
    draw.fillRect(100, 100, 2200, 1800);
    draw.fillStyle = "#222";
    draw.strokeStyle = "#555";
    draw.lineWidth = 3;
    draw.font = "36px Arial, Helvetica, sans-serif";
    draw.fillText("CERTIFICATE OF REGISTRATION", 800, 250);
    draw.fillText("Student No.: 2020-98765", 200, 350);
    draw.fillText("Name: SAMPLE, PERSON A.", 1200, 350);
    draw.fillText("First Semester, A.Y. 2026-2027", 200, 430);
    const columns = [200, 420, 1150, 1300, 1480, 1900];
    const rows = [
      ["CODE", "DESCRIPTION", "UNITS", "DAYS", "TIME", "ROOM"],
      ["IT 316", "Signal Routing", "3.0", "MW", "7:30-9:00 AM", "NGE 301"],
      ["GE 101", "Understanding the Self", "3.0", "TTh", "10:30-12:00 PM", "RM 204"],
      ["CC 381", "Interface Building", "3.0", "F", "1:00-4:00 PM", "CL 2"],
    ];
    rows.forEach((row, i) => {
      const y = 600 + i * 80;
      draw.strokeRect(180, y - 55, 1960, 80);
      row.forEach((text, n) => {
        draw.fillText(text, columns[n], y);
        draw.strokeRect(columns[n] - 20, y - 55, 1, 80);
      });
    });
    draw.fillText("Tuition Fee", 200, 1100);
    draw.fillText("43,210.00", 1150, 1100);
    draw.resetTransform();
    const shade = draw.createLinearGradient(0, 0, 2400, 2000);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.5)");
    draw.fillStyle = shade;
    draw.fillRect(0, 0, 2400, 2000);
    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
  });
  return Buffer.from(base64, "base64");
}

test("a photo and a scan of a study load are read on the device", async ({ home: page }) => {
  test.setTimeout(120_000);
  const sent = watchSent(page);
  const jpeg = await photo(page);
  await page.goto("/spaces/study-load");
  const file = page.getByLabel("Study load (PDF or photos)");
  await expect(file).toBeEnabled();
  const pick = () =>
    file.setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await pick();
  await expect(page.getByText("Reading the photo on your device.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Reading the photo on your device.")).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  await pick();
  const names = page.getByRole("textbox", { name: "Subject name" });
  await openRows(page);
  await expect(names).toHaveCount(3);
  await expect(names.nth(1)).toHaveValue("Understanding the Self");
  await expect(page.getByRole("textbox", { name: "Time" }).first()).toHaveValue("7:30-9:00 AM");
  await expect(box(page, "New value for Name")).toHaveValue("SAMPLE, PERSON A.");

  // The same page as a scanned PDF, which has no text of its own, in Settings.
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(jpeg);
  doc.addPage([720, 600]).drawImage(image, { x: 0, y: 0, width: 720, height: 600 });
  const scan = Buffer.from(await doc.save());
  await page.goto("/settings/details");
  const here = page.getByLabel("Fill these from a file");
  await expect(here).toBeEnabled();
  await here.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: scan });
  await expect(box(page, "New value for School year")).toHaveValue("2026-2027", { timeout: 60_000 });
  await expect(box(page, "New value for Semester")).toHaveValue("1st Semester");

  for (const secret of ["98765", "43,210", "PERSON", "%PDF", "JFIF", "cdn."]) {
    expect(sent(), secret).not.toContain(secret);
  }
});

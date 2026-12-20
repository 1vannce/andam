import type { Page } from "@playwright/test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { expect, menu, openSettings, test } from "./fixtures";

// Made-up documents only.
const LOAD = [
  "CERTIFICATE OF REGISTRATION",
  "Student No.: 2020-98765     Name: SAMPLE, PERSON A.",
  "Program: BS Samples     Year & Section: BSIT 3-1",
  "First Semester, A.Y. 2026-2027",
  "Subject Code     Description     Units     Days     Time     Room",
  "IT 316     Systems Integration     3     MW     7:30-9:00 AM     NGE 301",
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
  await box(page, "Sem").fill("2nd Semester");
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
  await expect(tick(page, "Sem")).toBeChecked();
  await expect(tick(page, "Program")).not.toBeChecked();
  await expect(page.getByText("Saved now: My own words")).toBeVisible();
  await tick(page, "Name").uncheck();
  await page.getByRole("button", { name: "Save 3 details" }).click();
  await expect(box(page, "Sem")).toHaveValue("1st Semester");
  await expect(box(page, "Section")).toHaveValue("BSIT 3-1");
  await expect(box(page, "A.Y.")).toHaveValue("2026-2027");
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
  const file = page.getByLabel("Fill these from a file");
  await expect(file).toBeEnabled();
  await file.setInputFiles(await pdf(["Just some text", "and more of it"]));
  await page.getByRole("button", { name: "An old worksheet or lesson plan" }).click({
    timeout: 20_000,
  });
  await expect(page.getByText("Nothing new was found")).toBeVisible();
});

test("one study load sets up the subjects and the saved details", async ({ home: page }) => {
  const sent = watchSent(page);
  await page.goto("/spaces/study-load");
  const file = page.getByLabel("Study load (PDF)");
  await expect(file).toBeEnabled();
  await file.setInputFiles(await pdf(LOAD));
  await page.getByRole("button", { name: "Set up 2 subjects" }).click({ timeout: 20_000 });
  await expect(page.getByText("2 subjects are set up.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Also fill your saved details" })).toBeVisible();
  await page.getByRole("button", { name: "Save 5 details" }).click();
  await expect(page.getByText("Your details are saved in Settings.")).toBeVisible();
  await page.goto("/settings");
  await expect(box(page, "Name")).toHaveValue("SAMPLE, PERSON A.");
  for (const secret of ["98765", "43,210", "CERTIFICATE", "%PDF"]) {
    expect(sent(), secret).not.toContain(secret);
  }
});

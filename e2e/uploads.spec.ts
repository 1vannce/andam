import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const MB = 1024 * 1024;
const pdf = (name: string, size: number) => ({
  name,
  mimeType: "application/pdf",
  buffer: Buffer.alloc(size, "x"),
});

const openSubject = async (page: Page) => {
  await page.goto("/spaces");
  await page.getByRole("link", { name: "Sample Biology", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Biology" })).toBeVisible();
};
const pick = (page: Page) => page.getByLabel("Add files");

test("files fill the storage, a full one takes no more, and deleting makes room", async ({
  home: page,
}) => {
  await page.goto("/settings");
  await expect(page.getByText("0 of 30 MB used")).toBeVisible();

  await openSubject(page);
  await pick(page).setInputFiles(pdf("Module 1.pdf", 24 * MB));
  await expect(page.getByText("1 file added.")).toBeVisible();
  await expect(page.getByText("Your storage is almost full: 24 of 30 MB used.")).toBeVisible();

  await pick(page).setInputFiles(pdf("Module 2.pdf", 7 * MB));
  await expect(page.getByText("This file is bigger than the storage you have left.")).toBeVisible();
  await page.getByRole("button", { name: "Close the message about Module 2.pdf" }).click();
  await pick(page).setInputFiles(pdf("Module 3.pdf", 6 * MB));
  await expect(page.getByText("30 of 30 MB used")).toBeVisible();
  await pick(page).setInputFiles(pdf("Module 4.pdf", 1));
  await expect(page.getByText("Your storage is full.")).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByText("Full, so you cannot add files.")).toBeVisible();
  await openSubject(page);
  await page.getByRole("button", { name: "Delete: Module 1.pdf" }).click();
  await page.getByRole("button", { name: /^Yes, delete it/ }).click();
  await expect(page.getByRole("link", { name: /Module 1\.pdf/ })).toHaveCount(0);
  await page.goto("/settings");
  await expect(page.getByText("6 of 30 MB used")).toBeVisible();
});

test("a photo is made smaller before it is sent, and still opens", async ({ home: page }) => {
  // A big photo of a page, drawn here.
  const photo = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 3000;
    canvas.height = 4000;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fdfcf7";
    context.fillRect(0, 0, 3000, 4000);
    context.fillStyle = "#222";
    context.font = "48px serif";
    for (let y = 200; y < 3900; y += 90) context.fillText("Trial 2: 9.81 m/s, 0.35 A, 12.6 cm", 200, y);
    const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), "image/png"));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await openSubject(page);
  await pick(page).setInputFiles({
    name: "Worksheet.png",
    mimeType: "image/png",
    // Real photos are far bigger than a drawn page, so pad it. A PNG ends before the padding.
    buffer: Buffer.concat([Buffer.from(photo), Buffer.alloc(8 * MB)]),
  });
  await expect(page.getByText("1 file added.")).toBeVisible();
  const link = page.getByRole("link", { name: /Worksheet\.jpg/ });
  const size = await page.evaluate(async (href) => {
    const bitmap = await createImageBitmap(await (await fetch(href)).blob());
    return [bitmap.width, bitmap.height];
  }, (await link.getAttribute("href"))!);
  expect(size).toEqual([1800, 2400]);
});

test("deleting the account also deletes its files", async ({ home: page }) => {
  await openSubject(page);
  await pick(page).setInputFiles([pdf("One.pdf", 10), pdf("Two.pdf", 10)]);
  await expect(page.getByText("2 files added.")).toBeVisible();
  await page.goto("/settings/delete");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account now" }).click();
  await expect(page.getByText("Your account is deleted, with everything in it.")).toBeVisible();
});

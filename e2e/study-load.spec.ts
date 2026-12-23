import type { Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { expect, test, openRows } from "./fixtures";

// Made-up study loads only.

// A scan with small print and codes that are mostly letters, as many school portals print
// them, with the fees beside the subjects.
async function scan(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [1450, 2050];
    const draw = canvas.getContext("2d")!;
    draw.fillStyle = "#fff";
    draw.fillRect(0, 0, 1450, 2050);
    draw.fillStyle = "#222";
    draw.font = "17px Arial, Helvetica, sans-serif";
    draw.fillText("CERTIFICATE OF REGISTRATION", 560, 200);
    const columns = [57, 165, 280, 670, 745, 905, 995, 1095, 1300];
    const rows = [
      ["SECTION", "SUBJECT", "DESCRIPTION", "UNIT", "TIME", "DAY", "ROOM", "FEE", "AMOUNT"],
      ["ZZ901", "QRS-TU", "KITE MAKING FOR BAKERS", "3.00", "PM-PM", "", "", "Sample Fee", "1234.00"],
      ["ZZ902", "QRS-VW", "PAPER BOATS II", "3.00", "PM-PM", "", "", "Kite Fee", "567.00"],
      ["ZZ903", "XYZ-Q 4507", "CLOUDS AND RAIN (LEC)", "3.00", "PM-PM", "", "", "Boat Fee", "89.00"],
      ["ZZ904", "XYZ-Q 4507L", "CLOUDS AND RAIN (LAB)", "1.00", "PM-PM", "", "", "Sand Fee", "76.00"],
      ["ZZ905", "XYZ-Q 4508", "SAND CASTLES", "3.00", "PM-PM", "", "", "Yarn Fee", "54.00"],
    ];
    rows.forEach((row, i) =>
      row.forEach((text, n) => draw.fillText(text, columns[n], 390 + i * 37)),
    );
    draw.fillText("Total Units", 165, 620);
    draw.fillText("13.00", 670, 620);
    return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
  });
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(Buffer.from(base64, "base64"));
  doc.addPage([696, 984]).drawImage(image, { x: 0, y: 0, width: 696, height: 984 });
  return Buffer.from(await doc.save());
}

const names = (page: Page) => page.getByRole("textbox", { name: "Subject name" });
const valuesOf = (page: Page) =>
  names(page).evaluateAll((boxes) => boxes.map((box) => (box as HTMLInputElement).value));

test("a scan with codes in letters is split into its subjects, in Title Case if asked", async ({
  home: page,
}) => {
  test.setTimeout(120_000);
  const buffer = await scan(page);
  await page.goto("/spaces/study-load");
  const file = page.getByLabel("Study load (PDF or photos)");
  await expect(file).toBeEnabled();
  await file.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer });
  await openRows(page);
  await expect(names(page)).toHaveCount(4);
  const read = [
    "KITE MAKING FOR BAKERS",
    "PAPER BOATS II",
    "CLOUDS AND RAIN",
    "SAND CASTLES",
  ];
  expect(await valuesOf(page)).toEqual(read);
  for (const keep of await page.getByRole("checkbox", { name: "Set up this subject" }).all()) {
    await expect(keep).toBeChecked();
  }

  const title = page.getByRole("checkbox", { name: "Write names in ALL CAPS as Title Case" });
  await expect(title).not.toBeChecked();
  await names(page).nth(3).fill("My own name");
  await title.check();
  expect(await valuesOf(page)).toEqual([
    "Kite Making for Bakers",
    "Paper Boats II",
    "Clouds and Rain",
    "My own name",
  ]);
  await title.uncheck();
  expect(await valuesOf(page)).toEqual([...read.slice(0, 3), "My own name"]);
});

test("the check step says what was not read, and keeps those lines on the device", async ({
  home: page,
}) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    sent.push(request.url(), request.postDataBuffer()?.toString("latin1") ?? "");
  });
  await page.goto("/spaces/study-load");
  const paste = async (...lines: string[]) => {
    await page.getByText("Or paste the subject list").click();
    await page.getByRole("textbox").fill(lines.join("\n"));
    await page.getByRole("button", { name: "Read the list" }).click();
  };
  await expect(page.getByLabel("Study load (PDF or photos)")).toBeEnabled();
  await paste(
    "XY 4507 Kite Making 3 MW 6:15-7:45 AM LAB 77",
    "#? Hidden Knitting 2 F 1:15-3:15 PM LAB 78",
    "Hidden Baking 3 F 3:15-5:15 PM LAB 78",
  );
  await expect(page.getByText("2 lines were not read")).toBeVisible();
  await expect(page.getByText("#? Hidden Knitting 2 F 1:15-3:15 PM LAB 78")).toBeVisible();
  await expect(page.getByText("This file could not be split into subjects.")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /Title Case/ })).toHaveCount(0);
  // A row that reads well stays folded. A name taken out opens it again on saving.
  const fold = page.locator("details").filter({ hasText: "Change" });
  await expect(fold).not.toHaveAttribute("open");
  await openRows(page);
  await names(page).fill("");
  await fold.locator("summary").click();
  await expect(names(page)).toBeHidden();
  await page.getByRole("button", { name: "Set up 1 subject" }).click();
  await expect(names(page)).toBeFocused();
  await names(page).fill("Kite Making");
  await page.getByRole("button", { name: "Set up 1 subject" }).click();
  await expect(page.getByText("1 subject is set up.")).toBeVisible();
  expect(sent.join("\n")).toContain("Kite Making");
  expect(sent.join("\n")).not.toContain("Hidden");

  await page.goto("/spaces/study-load");
  await expect(page.getByLabel("Study load (PDF or photos)")).toBeEnabled();
  await paste("XY 4507 KITE MAKING 300 ZZ1 PAPER BOATS 300");
  await expect(
    page.getByText("This file could not be split into subjects. Try a photo, or paste the list."),
  ).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Set up this subject" })).not.toBeChecked();
});

import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, test } from "vitest";
import { readDocument } from "./document";
import { FONT_FILES, toPdf } from "./export-pdf";
import { toWord } from "./export-word";

const loadFont = async (file: string) =>
  new Uint8Array(readFileSync(`public/fonts/${file}`)).buffer;

// A .docx is a zip. This reads one file out of it, through the zip's own index.
async function readWord(blob: Blob, name: string) {
  const zip = Buffer.from(await blob.arrayBuffer());
  let at = zip.readUInt32LE(zip.lastIndexOf("PK\x05\x06", undefined, "latin1") + 16);
  while (zip.readUInt32LE(at) === 0x02014b50) {
    const nameLength = zip.readUInt16LE(at + 28);
    const found = zip.toString("utf8", at + 46, at + 46 + nameLength);
    if (found === name) {
      const local = zip.readUInt32LE(at + 42);
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + zip.readUInt32LE(at + 20));
      return (zip.readUInt16LE(at + 10) === 0 ? data : inflateRawSync(data)).toString();
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  throw new Error(`${name} is not in the file`);
}

const SYMBOLS = "Niña ₱5 αβγΔΩπ 25 °C H₂O m² v₀ 10⁻³ × ÷ ± ≈ ≤ ≥ √ → ½ “quoted” –";

describe("Word", () => {
  const xmlOf = async (text: string, paper: "a4" | "short" = "a4", kind?: string) =>
    readWord(await toWord(readDocument(text, kind), paper), "word/document.xml");

  test("has the right paper size", async () => {
    expect(await xmlOf("x")).toMatch(/w:w="11906" w:h="16838"/);
    expect(await xmlOf("x", "short")).toMatch(/w:w="12240" w:h="15840"/);
  });

  test("keeps every symbol and highlights blanks", async () => {
    const xml = await xmlOf(`${SYMBOLS}\n\nName: [BLANK: your name]`);
    expect(xml).toContain(SYMBOLS);
    expect(xml).toMatch(/w:highlight w:val="yellow"\/>.*?\[BLANK: your name\]/);
  });

  test("numbers lists by itself only when the numbers run on", async () => {
    expect(await xmlOf("3. a\n4. b")).toContain("<w:numPr>");
    const skipping = await xmlOf("1. a\n5. b");
    expect(skipping).not.toContain("<w:numPr>");
    expect(skipping).toContain("5.");
  });

  test("the worksheet header has no borders, and other tables do", async () => {
    const header =
      "| Program: | Course: |\n|---|---|\n| A.Y.: | Sem: |\n\n# Title\n\n| Trial | Mass |\n|---|---|\n| 1 | |";
    const [first, second] = (await xmlOf(header, "a4", "lab-worksheet")).match(
      /<w:tblBorders>.*?<\/w:tblBorders>/g,
    )!;
    expect(first).not.toContain('"single"');
    expect(second).not.toContain('"none"');
  });
});

describe("PDF", () => {
  const make = (text: string, paper: "a4" | "short" = "a4") =>
    toPdf(readDocument(text), paper, loadFont);
  const pagesOf = async (text: string, paper?: "a4" | "short") =>
    (await PDFDocument.load((await make(text, paper)).bytes)).getPages();

  test("has the right paper size", async () => {
    const [a4] = await pagesOf("x");
    expect([a4.getWidth(), a4.getHeight()]).toEqual([595.28, 841.89]);
    const [short] = await pagesOf("x", "short");
    expect([short.getWidth(), short.getHeight()]).toEqual([612, 792]);
  });

  test("can draw every symbol in every style, and reports what it cannot", async () => {
    for (const text of [SYMBOLS, `**${SYMBOLS}**`, `*${SYMBOLS}*`, `***${SYMBOLS}***`]) {
      expect((await make(`${text} ☐ ✓ ∴`)).missing).toEqual([]);
    }
    // An n with a loose tilde is drawn as one letter.
    expect((await make("Nin\u0303a")).missing).toEqual([]);
    expect((await make("Done 🎉")).missing).toEqual(["🎉"]);
  });

  test("loads only the fonts the text needs", async () => {
    const loaded: string[] = [];
    const watch = (file: string) => {
      loaded.push(file);
      return loadFont(file);
    };
    await toPdf(readDocument("Plain text"), "a4", watch);
    expect(loaded).toEqual([FONT_FILES.regular]);
  });

  test.each([
    ["long text", "word ".repeat(3000)],
    ["a word longer than a line", "x".repeat(5000)],
    ["a table cell taller than a page", `| A | B |\n|---|---|\n| ${"word ".repeat(1500)} | b |`],
    ["many rows", `| A | B |\n|---|---|\n${"| 1 | 2 |\n".repeat(120)}`],
  ])("%s runs on to more pages", async (_case, text) => {
    expect((await pagesOf(text)).length).toBeGreaterThan(1);
  });

  test("an empty document still opens", async () => {
    expect(await pagesOf("")).toHaveLength(1);
  });
});

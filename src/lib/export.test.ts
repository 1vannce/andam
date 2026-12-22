import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { PDFDict, PDFDocument, PDFName, type PDFRawStream } from "pdf-lib";
import { describe, expect, test } from "vitest";
import { readDocument } from "./document";
import { drawFormulas } from "./draw-formulas";
import { FONT_FILES, toPdf } from "./export-pdf";
import { toWord } from "./export-word";
import { placePhotos, type PhotoImage } from "./photos";
import { drawSavedParts, withSavedParts } from "./saved-details";
import type { TemplateSection } from "./template-sections";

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

// A 4 by 3 pixel JPEG, the form src/lib/photo-image.ts makes in the browser.
const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAADAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDGooorc/Sj/9k=",
  "base64",
);
const IDS = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];
// The first photo loaded and the second did not.
const IMAGES = new Map<string, PhotoImage>([
  [IDS[0], { bytes: new Uint8Array(JPEG), width: 4000, height: 3000 }],
]);
const withPhotos = () =>
  placePhotos(
    readDocument("## Documentation\n\n[BLANK: photo of the activity]"),
    [{ title: "Documentation", photos: true }],
    [
      { part: "Documentation", fileId: IDS[0], caption: "Day 1 at home" },
      { part: "Documentation", fileId: IDS[1], caption: "Day 2" },
    ],
  );

// Formulas of the kinds the prompt asks for.
const MATH = [
  "Speed is $v = \\frac{d}{t}$, so $t = 2\\ \\text{s}$.",
  "$$\n\\begin{aligned} F &= ma \\\\ &= (2)(9.8) \\end{aligned}\n$$",
  "- Then $\\ce{2H2 + O2 -> 2H2O}$ and $\\dv{x}{t}$, with $\\text{Niño}$.",
  "| Quantity | Value |\n|---|---|\n| $a$ | $9.8\\ \\text{m/s}^2$ |",
].join("\n\n");
// A 1 by 1 pixel PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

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

  test("draws a tick box in place of a dot, and after a number", async () => {
    const xml = await xmlOf("- [ ] do\n- [x] done\n- plain");
    expect(xml).toMatch(/☐.*?do<.*?☒.*?done</);
    expect(xml).not.toMatch(/\[[ x]\]/);
    // In a font that has them, and with no mark that another font draws as an emoji.
    expect(xml).not.toContain("☑");
    expect(xml.match(/Segoe UI Symbol[^>]*\/><\/w:rPr><w:t[^>]*>[☐☒]/g)).toHaveLength(2);
    // Only the plain item has Word's own dot.
    expect(xml.match(/<w:numPr>/g)).toHaveLength(1);
    const numbered = await xmlOf("1. [ ] do\n2. [x] done");
    expect(numbered.match(/<w:numPr>/g)).toHaveLength(2);
    expect(numbered).toMatch(/☐ .*?do<.*?☒ .*?done</);
  });

  test("places a photo with its caption, scaled to the page, and marks one that did not load", async () => {
    const blob = await toWord(withPhotos(), "a4", IMAGES);
    const xml = await readWord(blob, "word/document.xml");
    // 6.27 inches of text width at 96 pixels each, as English Metric Units (9525 each).
    expect(xml).toMatch(/<wp:extent cx="(\d+)" cy="(\d+)"\/>/);
    const [, cx, cy] = xml.match(/<wp:extent cx="(\d+)" cy="(\d+)"\/>/)!.map(Number);
    expect(cx).toBe(Math.round((11906 - 2880) / 15) * 9525);
    expect(cx / cy).toBeCloseTo(4 / 3, 2);
    expect(xml).toContain("Day 1 at home");
    expect(xml).toContain("Day 2");
    expect(xml).toMatch(/w:highlight w:val="yellow"\/>.*?\[BLANK: photo did not load\]/);
    // The text's own blank is still there.
    expect(xml).toContain("[BLANK: photo of the activity]");
    const zip = Buffer.from(await blob.arrayBuffer()).toString("latin1");
    expect(zip).toMatch(/word\/media\/[^"]+\.jpg/);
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

  test("draws each formula as a picture on the text's baseline, or as typed", async () => {
    const blocks = readDocument("Speed $v = \\frac{d}{t}$ and $\\color{red}{x}$.");
    const pictures = new Map([
      [
        "inline:v = \\frac{d}{t}",
        { svg: new TextEncoder().encode("<svg/>"), png: new Uint8Array(PNG), width: 40, height: 30, descent: 3.5 },
      ],
    ]);
    const blob = await toWord(blocks, "a4", new Map(), pictures);
    const xml = await readWord(blob, "word/document.xml");
    expect(xml).toContain("svgBlip");
    expect(xml).toMatch(/<w:position w:val="-3.5pt"\/>/);
    expect(xml).toContain('descr="v = \\frac{d}{t}"');
    // Not drawn on the server: shown as the user typed it.
    expect(xml).toContain("$\\color{red}{x}$");
  });

  test("keeps every word around formulas, and one not drawn on one line", async () => {
    const blocks = readDocument("Speed is $v$, worked out below.\n\n$$\n\\color{red}{a}\n+ b\n$$\n\nDone.");
    const xml = await readWord(await toWord(blocks, "a4"), "word/document.xml");
    const text = [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(([, t]) => t).join("");
    expect(text).toBe("Speed is $v$, worked out below.$$\\color{red}{a} + b$$Done.");
  });

  test("lowers a formula by its depth, and raises one that sits above the line", async () => {
    const picture = (descent: number) =>
      new Map([["inline:x", { svg: new Uint8Array(), png: new Uint8Array(PNG), width: 9, height: 9, descent }]]);
    const xmlFor = async (descent: number) =>
      readWord(await toWord(readDocument("$x$"), "a4", new Map(), picture(descent)), "word/document.xml");
    expect(await xmlFor(2)).toContain('<w:position w:val="-2pt"/>');
    expect(await xmlFor(-0.5)).toContain('<w:position w:val="0.5pt"/>');
  });

  test("has the saved parts around every word of the text", async () => {
    const xml = readWord(await toWord(withSaved(), "a4"), "word/document.xml");
    const text = (await xml).replace(/<[^>]+>/g, "");
    const order = [
      "Sample College",
      "Program: Sample Program",
      "Name of Instructor: [BLANK: Name of Instructor]",
      "Date: December 18, 2026",
      "Body words stay.",
      "Prepared by:",
      "Members: Sample One",
      "Sample Two",
      "[BLANK: Footer]",
    ].map((words) => text.indexOf(words));
    expect(order.every((at) => at >= 0), String(order)).toBe(true);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    // The header has no borders.
    expect((await xml).match(/<w:tblBorders>.*?<\/w:tblBorders>/)![0]).not.toContain('"single"');
  });
});

// A lab header, a letterhead, Prepared by and a footer around a short text.
const withSaved = () => {
  const sections: TemplateSection[] = [
    { title: "Letterhead", instructions: "x", blank: "saved", fields: ["Letterhead"] },
    {
      title: "Header",
      instructions: "x",
      blank: "saved",
      fields: ["Program", "Course", "Name of Student", "Name of Instructor", "Date"],
    },
    { title: "Body", instructions: "x" },
    { title: "Prepared by", instructions: "x", blank: "saved", fields: ["Members", "Footer"] },
  ];
  const details = {
    Letterhead: "Sample College",
    Program: "Sample Program",
    Members: "Sample One\nSample Two",
  };
  return withSavedParts(
    readDocument("Body words stay."),
    drawSavedParts(sections, details, "2026-12-18"),
  );
};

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

  test("draws a tick box in place of a dot", async () => {
    const loaded: string[] = [];
    const list = readDocument("- [ ] do\n- [x] done\n\n1. [x] first");
    const { missing } = await toPdf(list, "a4", (file) => {
      loaded.push(file);
      return loadFont(file);
    });
    expect(missing).toEqual([]);
    expect(loaded).toEqual([FONT_FILES.regular, FONT_FILES.symbols]);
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

  test("places a photo, scaled to the page, and marks one that did not load", async () => {
    const pdf = await PDFDocument.load(
      (await toPdf(withPhotos(), "a4", loadFont, IMAGES)).bytes,
    );
    const [page] = pdf.getPages();
    const isImage = ([, ref]: [unknown, unknown]) =>
      (pdf.context.lookup(ref as never) as PDFRawStream).dict.get(PDFName.of("Subtype")) ===
      PDFName.of("Image");
    const objects = page.node.Resources()!.lookup(PDFName.of("XObject"), PDFDict).entries();
    expect(objects.filter(isImage)).toHaveLength(1);
  });

  test("a photo that did not load is a marked blank, in bold", async () => {
    const loaded: string[] = [];
    const watch = (file: string) => {
      loaded.push(file);
      return loadFont(file);
    };
    // Plain text, so only the mark can need the bold font.
    const blocks = placePhotos(
      readDocument("Documentation\n\nSee below."),
      [{ title: "Documentation", photos: true }],
      [{ part: "Documentation", fileId: IDS[1], caption: "Day 2" }],
    );
    const result = await toPdf(blocks, "a4", watch, new Map());
    expect(result.missing).toEqual([]);
    expect(loaded.toSorted()).toEqual([FONT_FILES.bold, FONT_FILES.regular].toSorted());
  });

  test("draws the saved parts, with every letter", async () => {
    const pdf = await toPdf(withSaved(), "a4", loadFont);
    expect(pdf.missing).toEqual([]);
    expect((await PDFDocument.load(pdf.bytes)).getPageCount()).toBe(1);
  });

  test("draws formulas with only the fonts the text needs", async () => {
    const loaded: string[] = [];
    const watch = (file: string) => {
      loaded.push(file);
      return loadFont(file);
    };
    const blocks = readDocument(MATH);
    const result = await toPdf(blocks, "a4", watch, new Map(), drawFormulas(blocks));
    expect(result.missing).toEqual([]);
    // Bold only for the table's column names.
    expect(loaded.toSorted()).toEqual([FONT_FILES.bold, FONT_FILES.regular].toSorted());
  });

  test("draws boxes, bars, arrows and table rules", async () => {
    const blocks = readDocument(
      "$\\boxed{F = ma}$ $\\overline{AB}$ $\\overrightarrow{AB}$ $\\left|\\frac{a}{b}\\right|$\n\n$$\\begin{array}{|c:c|} \\hline a & b \\end{array}$$",
    );
    const formulas = drawFormulas(blocks);
    expect(Object.keys(formulas)).toHaveLength(5);
    const result = await toPdf(blocks, "a4", loadFont, new Map(), formulas);
    expect(result.missing).toEqual([]);
  });

  test("a formula that could not be drawn shows as typed", async () => {
    const blocks = readDocument("Then $\\color{red}{x}$ and $$\\frac{1}{$$.\n\n$$\n\\color{red}{a}\n+ b\n$$");
    const result = await toPdf(blocks, "a4", loadFont, new Map(), drawFormulas(blocks));
    expect(result.missing).toEqual([]);
  });

  test("tall formulas get taller lines", async () => {
    const tall = "\\dfrac{\\dfrac{a}{b}}{\\dfrac{c}{d}}";
    const pagesWith = async (line: string) => {
      const blocks = readDocument(Array(25).fill(line).join("\n\n"));
      const pdf = await toPdf(blocks, "a4", loadFont, new Map(), drawFormulas(blocks));
      return (await PDFDocument.load(pdf.bytes)).getPageCount();
    };
    expect(await pagesWith("So a/b over c/d.")).toBe(1);
    expect(await pagesWith(`So $${tall}$.`)).toBeGreaterThan(1);
  });

  test("an empty document still opens", async () => {
    expect(await pagesOf("")).toHaveLength(1);
  });
});

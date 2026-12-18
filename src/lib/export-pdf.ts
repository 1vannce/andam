import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { columnWidths, type Align, type Block, type Run } from "./document";
import type { Paper } from "./paper";
import { MISSING_PHOTO, fitPhoto, type PhotoImages } from "./photos";

// Loaded only when a download starts. See src/app/(app)/items/download.tsx.

export type FontName = "regular" | "bold" | "italic" | "boldItalic" | "symbols";
// Open-licensed fonts (public/fonts/LICENSE.txt) with Filipino and Greek letters,
// subscripts, superscripts and math signs. "symbols" fills in marks such as ☐ and ✓.
export const FONT_FILES: Record<FontName, string> = {
  regular: "DejaVuSerif.ttf",
  bold: "DejaVuSerif-Bold.ttf",
  italic: "DejaVuSerif-Italic.ttf",
  boldItalic: "DejaVuSerif-BoldItalic.ttf",
  symbols: "DejaVuSans.ttf",
};

// PDF measures in points: 72 to an inch.
const SIZES: Record<Paper, [width: number, height: number]> = {
  a4: [595.28, 841.89],
  short: [612, 792],
};
const MARGIN = 72;
const SIZE = 11;
const LEADING = 1.4;
const INDENT = 22;
const CELL = 5;
const HEADING_SIZES = [16, 14, 12.5, 11.5, 11, 11];
const BLACK = rgb(0, 0, 0);
const GRAY = rgb(0.5, 0.5, 0.5);
const YELLOW = rgb(1, 0.93, 0.4);

// A bit of text in one font. A word can hold several, as in H₂O with a real subscript.
type Piece = {
  text: string;
  font: PDFFont;
  size: number;
  width: number;
  rise: number;
  run: Run;
};
type Line = { pieces: Piece[]; width: number; size: number };

export type PdfResult = {
  bytes: Uint8Array<ArrayBuffer>;
  // Characters that no font here can draw, such as emoji. The page shows a box for them.
  missing: string[];
};

export async function toPdf(
  blocks: Block[],
  paper: Paper,
  loadFont: (file: string) => Promise<ArrayBuffer>,
  images: PhotoImages = new Map(),
): Promise<PdfResult> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const hasImage = (fileId: string) => images.has(fileId);
  const fonts = await loadFonts(pdf, blocks, loadFont, hasImage);
  const missing = new Set<string>();

  const [pageWidth, pageHeight] = SIZES[paper];
  const bottom = MARGIN;
  let page: PDFPage = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - MARGIN;

  const newPage = () => {
    page = pdf.addPage([pageWidth, pageHeight]);
    y = pageHeight - MARGIN;
  };
  const makeRoom = (height: number) => {
    if (y - height < bottom && y < pageHeight - MARGIN) newPage();
  };
  // Space between blocks means nothing at the top of a page.
  const gap = (height: number) => {
    if (y < pageHeight - MARGIN) y -= height;
  };

  function pieces(run: Run, size: number): Piece[] {
    const bold = run.bold || run.blank;
    const main = bold
      ? run.italic
        ? fonts.boldItalic
        : fonts.bold
      : run.italic
        ? fonts.italic
        : fonts.regular;
    const small = run.sub || run.sup;
    const pieceSize = small ? size * 0.68 : size;
    const rise = run.sup ? size * 0.36 : run.sub ? -size * 0.14 : 0;

    const list: Piece[] = [];
    for (const char of run.text) {
      const code = char.codePointAt(0)!;
      let font = main;
      if (!main!.has(code)) {
        if (fonts.symbols?.has(code)) font = fonts.symbols;
        else missing.add(char);
      }
      const last = list.at(-1);
      if (last && last.font === font!.font) last.text += char;
      else list.push({ text: char, font: font!.font, size: pieceSize, width: 0, rise, run });
    }
    for (const piece of list) {
      piece.width = piece.font.widthOfTextAtSize(piece.text, piece.size);
    }
    return list;
  }

  // Breaks text into lines. Spaces may hang off the end of a line.
  function wrap(runs: Run[], width: number, size = SIZE): Line[] {
    const lines: Line[] = [];
    let line: Line = { pieces: [], width: 0, size };
    let word: Piece[] = [];
    let wordWidth = 0;

    const endLine = () => {
      while (line.pieces.length > 1 && !line.pieces.at(-1)!.text.trim()) {
        line.width -= line.pieces.pop()!.width;
      }
      lines.push(line);
      line = { pieces: [], width: 0, size };
    };
    const put = (piece: Piece) => {
      line.pieces.push(piece);
      line.width += piece.width;
    };
    const endWord = () => {
      if (word.length === 0) return;
      if (line.width + wordWidth > width && line.pieces.length > 0) endLine();
      if (wordWidth <= width) word.forEach(put);
      else {
        // Too long for any line, such as a web address: break it where it fits.
        for (const piece of word) {
          for (const char of piece.text) {
            const charWidth = piece.font.widthOfTextAtSize(char, piece.size);
            if (line.width + charWidth > width && line.pieces.length > 0) endLine();
            put({ ...piece, text: char, width: charWidth });
          }
        }
      }
      word = [];
      wordWidth = 0;
    };

    for (const run of runs) {
      for (const part of run.text.split(/(\n| +)/).filter(Boolean)) {
        if (part === "\n") {
          endWord();
          endLine();
        } else if (part.trim() === "" && !part.includes("\u00a0")) {
          endWord();
          pieces({ ...run, text: part }, size).forEach(put);
        } else {
          for (const piece of pieces({ ...run, text: part }, size)) {
            word.push(piece);
            wordWidth += piece.width;
          }
        }
      }
    }
    endWord();
    endLine();
    return lines;
  }

  function drawLine(line: Line, left: number, width: number, align: Align, top: number) {
    let x =
      left +
      (align === "right" ? width - line.width : align === "center" ? (width - line.width) / 2 : 0);
    const base = top - line.size * 1.05;
    // All the marks first, so none covers the letter before it.
    let markX = x;
    for (const piece of line.pieces) {
      if (piece.run.blank) {
        page.drawRectangle({
          x: markX,
          y: base - line.size * 0.28,
          width: piece.width,
          height: line.size * 1.25,
          color: YELLOW,
        });
      }
      markX += piece.width;
    }
    for (const piece of line.pieces) {
      if (piece.text.trim()) {
        page.drawText(piece.text, {
          x,
          y: base + piece.rise,
          size: piece.size,
          font: piece.font,
          color: BLACK,
        });
      }
      if (piece.run.strike) {
        page.drawLine({
          start: { x, y: base + line.size * 0.3 },
          end: { x: x + piece.width, y: base + line.size * 0.3 },
          thickness: 0.7,
          color: BLACK,
        });
      }
      x += piece.width;
    }
  }

  const contentRight = pageWidth - MARGIN;

  function drawText(runs: Run[], left: number, size = SIZE) {
    const height = size * LEADING;
    const width = contentRight - left;
    const lines = wrap(runs, width, size);
    // Two lines stay together, so a page never starts or ends with one line alone.
    if (lines.length > 1) makeRoom(2 * height);
    lines.forEach((line, i) => {
      makeRoom(i === lines.length - 2 ? 2 * height : height);
      drawLine(line, left, width, "left", y);
      y -= height;
    });
  }

  function drawBlocks(list: Block[], left: number, tight = false) {
    list.forEach((block, i) => {
      if (i > 0) gap(tight ? 3 : 7);
      switch (block.type) {
        case "heading": {
          const size = HEADING_SIZES[block.level - 1];
          if (i > 0) gap(6);
          const runs = block.runs.map((run) => ({ ...run, bold: true }));
          const own = wrap(runs, contentRight - left, size).length * size * LEADING;
          // Never alone at the bottom of a page.
          makeRoom(own + 3 * SIZE * LEADING);
          drawText(runs, left, size);
          break;
        }
        case "paragraph":
          drawText(block.runs, left);
          break;
        case "code":
          drawText([{ text: block.text }], left);
          break;
        case "quote":
          drawBlocks(block.blocks, left + INDENT);
          break;
        case "rule":
          makeRoom(8);
          page.drawLine({
            start: { x: left, y: y - 4 },
            end: { x: contentRight, y: y - 4 },
            thickness: 0.7,
            color: GRAY,
          });
          y -= 8;
          break;
        case "list": {
          // Room for the widest number, such as "100.".
          const labels = block.items.map((item) => wrap([{ text: item.label }], Infinity)[0]);
          const indent = Math.max(INDENT, ...labels.map((label) => label.width + 8));
          block.items.forEach((item, n) => {
            if (n > 0) gap(3);
            makeRoom(2 * SIZE * LEADING);
            drawLine(labels[n], left, indent, "left", y);
            if (item.blocks.length === 0) y -= SIZE * LEADING;
            drawBlocks(item.blocks, left + indent, true);
          });
          break;
        }
        case "table":
          drawTable(block, left);
          break;
        case "photo":
          drawPhoto(block, left);
      }
    });
  }

  async function embedPhotos() {
    const embedded = new Map<string, Awaited<ReturnType<typeof pdf.embedJpg>>>();
    for (const [fileId, image] of images) embedded.set(fileId, await pdf.embedJpg(image.bytes));
    return embedded;
  }
  const pictures = await embedPhotos();

  function drawPhoto(photo: Extract<Block, { type: "photo" }>, left: number) {
    const image = images.get(photo.fileId);
    const picture = pictures.get(photo.fileId);
    if (!image || !picture) {
      drawText([MISSING_PHOTO], left);
    } else {
      const width = contentRight - left;
      const size = fitPhoto(image, width, (pageHeight - 2 * MARGIN) * 0.6);
      // The caption's first line stays on the same page as the photo.
      makeRoom(size.height + (photo.caption.length > 0 ? 4 + SIZE * LEADING : 0));
      page.drawImage(picture, {
        x: left + (width - size.width) / 2,
        y: y - size.height,
        width: size.width,
        height: size.height,
      });
      y -= size.height;
    }
    if (photo.caption.length > 0) {
      y -= 4;
      drawCentered(photo.caption, left);
    }
  }

  function drawCentered(runs: Run[], left: number) {
    const height = SIZE * LEADING;
    const width = contentRight - left;
    for (const line of wrap(runs, width)) {
      makeRoom(height);
      drawLine(line, left, width, "center", y);
      y -= height;
    }
  }

  function drawTable(table: Extract<Block, { type: "table" }>, left: number) {
    const all = table.header ? [table.header, ...table.rows] : table.rows;
    const total = contentRight - left;
    const widths = columnWidths(all, table.borders).map((share) => share * total);
    const height = SIZE * LEADING;
    const cells = all.map((row, n) =>
      widths.map((width, x) =>
        wrap(
          (row[x] ?? []).map((run) =>
            table.header && n === 0 ? { ...run, bold: true } : run,
          ),
          width - 2 * CELL,
        ),
      ),
    );

    const drawRow = (row: Line[][], from: number, to: number) => {
      const rowHeight = (to - from) * height + 2 * CELL;
      let x = left;
      row.forEach((lines, column) => {
        const width = widths[column];
        if (table.borders) {
          page.drawRectangle({
            x,
            y: y - rowHeight,
            width,
            height: rowHeight,
            borderColor: BLACK,
            borderWidth: 0.6,
          });
        }
        lines.slice(from, to).forEach((line, i) => {
          drawLine(
            line,
            x + CELL,
            width - 2 * CELL,
            table.align[column] ?? "left",
            y - CELL - i * height,
          );
        });
        x += width;
      });
      y -= rowHeight;
    };

    const tallest = (row: Line[][]) => Math.max(...row.map((lines) => lines.length));
    const fits = (count: number) => y - (count * height + 2 * CELL) >= bottom;
    const wholePage = pageHeight - 2 * MARGIN;

    cells.forEach((row, n) => {
      const count = tallest(row);
      const header = table.header && n > 0 ? cells[0] : undefined;
      const headerHeight = header ? tallest(header) * height + 2 * CELL : 0;
      const startPage = () => {
        newPage();
        // The column names again, as Word does, unless they fill the page.
        if (header && headerHeight < wholePage / 3) drawRow(header, 0, tallest(header));
      };
      // Keep the names of the columns with the first row.
      const withNext = table.header && n === 0 && cells[1] ? tallest(cells[1]) + 1 : 0;
      if (!fits(count + Math.min(withNext, 4)) && y < pageHeight - MARGIN) startPage();

      let from = 0;
      while (from < count) {
        const space = Math.max(1, Math.floor((y - bottom - 2 * CELL) / height));
        const to = Math.min(count, from + space);
        drawRow(row, from, to);
        from = to;
        if (from < count) startPage();
      }
    });
    y -= 4;
  }

  drawBlocks(blocks.map(cleanBlock), MARGIN);
  const bytes = await pdf.save();
  return { bytes: new Uint8Array(bytes), missing: [...missing] };
}

type LoadedFont = { font: PDFFont; has: (code: number) => boolean };

// Loads only the fonts this text needs.
async function loadFonts(
  pdf: PDFDocument,
  blocks: Block[],
  loadFont: (file: string) => Promise<ArrayBuffer>,
  hasImage: (fileId: string) => boolean,
): Promise<Record<"regular", LoadedFont> & Partial<Record<FontName, LoadedFont>>> {
  const load = async (name: FontName): Promise<LoadedFont> => {
    const font = await pdf.embedFont(await loadFont(FONT_FILES[name]), {
      subset: true,
      // Joined letters such as "fi" would copy out of the PDF as one odd sign.
      features: { liga: false, clig: false, dlig: false },
    });
    const codes = new Set(font.getCharacterSet());
    return { font, has: (code) => codes.has(code) };
  };

  const runs = blocks.flatMap((block) => runsIn(cleanBlock(block), hasImage));
  const bold = (run: Run) => Boolean(run.bold || run.blank);
  const needed: FontName[] = ["regular"];
  if (runs.some((run) => bold(run) && !run.italic)) needed.push("bold");
  if (runs.some((run) => !bold(run) && run.italic)) needed.push("italic");
  if (runs.some((run) => bold(run) && run.italic)) needed.push("boldItalic");

  const fonts: Partial<Record<FontName, LoadedFont>> = {};
  await Promise.all(
    needed.map(async (name) => {
      fonts[name] = await load(name);
    }),
  );
  const regular = fonts.regular!;
  const text = runs.map((run) => run.text).join("");
  if ([...text].some((char) => char !== "\n" && !regular.has(char.codePointAt(0)!))) {
    fonts.symbols = await load("symbols");
  }
  return { ...fonts, regular };
}

// Headings and column names are drawn bold, so they count as bold here.
function runsIn(block: Block, hasImage: (fileId: string) => boolean): Run[] {
  const asBold = (runs: Run[]) => runs.map((run) => ({ ...run, bold: true }));
  switch (block.type) {
    case "heading":
      return asBold(block.runs);
    case "paragraph":
      return block.runs;
    case "code":
      return [{ text: block.text }];
    case "quote":
      return block.blocks.flatMap((inner) => runsIn(inner, hasImage));
    case "list":
      return block.items.flatMap((item) => [
        { text: item.label },
        ...item.blocks.flatMap((inner) => runsIn(inner, hasImage)),
      ]);
    case "table":
      return [...asBold((block.header ?? []).flat()), ...block.rows.flat(2)];
    case "rule":
      return [];
    case "photo":
      return hasImage(block.fileId) ? block.caption : [MISSING_PHOTO, ...block.caption];
  }
}

// Same text, in the form the fonts can draw: "n" plus a loose tilde becomes "ñ",
// tabs become spaces, and marks with no shape of their own are left out.
const clean = (text: string) =>
  text
    .normalize("NFC")
    .replace(/\r/g, "")
    .replace(/\t/g, "    ")
    .replace(/[\u200b-\u200f\u2060\ufe0e\ufe0f\ufeff\u00ad]/g, "");

function cleanBlock(block: Block): Block {
  const runs = (list: Run[]) => list.map((run) => ({ ...run, text: clean(run.text) }));
  switch (block.type) {
    case "heading":
    case "paragraph":
      return { ...block, runs: runs(block.runs) };
    case "code":
      return { ...block, text: clean(block.text) };
    case "quote":
      return { ...block, blocks: block.blocks.map(cleanBlock) };
    case "list":
      return {
        ...block,
        items: block.items.map((item) => ({
          ...item,
          blocks: item.blocks.map(cleanBlock),
        })),
      };
    case "table":
      return {
        ...block,
        header: block.header?.map(runs) ?? null,
        rows: block.rows.map((row) => row.map(runs)),
      };
    case "rule":
      return block;
    case "photo":
      return { ...block, caption: runs(block.caption) };
  }
}

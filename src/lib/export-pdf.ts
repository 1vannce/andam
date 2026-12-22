import fontkit from "@pdf-lib/fontkit";
import {
  LineCapStyle,
  PDFDocument,
  clip,
  closePath,
  concatTransformationMatrix,
  endPath,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { columnWidths, markOf, typedMath, type Align, type Block, type Run } from "./document";
import {
  IDENTITY,
  formulaKey,
  measure,
  multiply,
  numberOf,
  readTransform,
  type Formula,
  type Formulas,
  type Matrix,
  type Shape,
} from "./formulas";
import { PAPER_SIZES as SIZES, type Paper } from "./paper";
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
  // A formula, drawn this many points to the em.
  formula?: { shapes: Formula; em: number };
};
// `above` and `below`: room a tall formula needs past the usual line, in points.
type Line = {
  pieces: Piece[];
  width: number;
  size: number;
  above: number;
  below: number;
  center?: boolean;
};

// The usual line: 1.05 of the size above the baseline, and the rest of LEADING below.
const ABOVE = 1.05;
const lineHeight = (line: Line) => line.size * LEADING + line.above + line.below;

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
  formulas: Formulas = {},
): Promise<PdfResult> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const hasImage = (fileId: string) => images.has(fileId);
  const fonts = await loadFonts(pdf, blocks, loadFont, hasImage, formulas);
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

  function pieces(run: Run, size: number, room = Infinity): Piece[] {
    if (run.math) {
      const formula = formulas[formulaKey(run)];
      // Not drawn: shown as typed.
      if (!formula) return pieces({ ...run, math: undefined, text: typedMath(run, true) }, size);
      const { width } = measure(formula);
      // Smaller when it is wider than the line, since it cannot break.
      const em = Math.min(size, room / width);
      return [
        {
          text: "",
          font: fonts.regular.font,
          size,
          width: width * em,
          rise: 0,
          run,
          formula: { shapes: formula, em },
        },
      ];
    }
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
    const empty = (): Line => ({
      pieces: [],
      width: 0,
      size,
      above: 0,
      below: 0,
    });
    let line = empty();
    let word: Piece[] = [];
    let wordWidth = 0;

    const endLine = () => {
      while (
        line.pieces.length > 1 &&
        !line.pieces.at(-1)!.formula &&
        !line.pieces.at(-1)!.text.trim()
      ) {
        line.width -= line.pieces.pop()!.width;
      }
      // Room for formulas taller or deeper than the letters, with a little space.
      for (const { formula } of line.pieces) {
        if (!formula) continue;
        const { ascent, descent } = measure(formula.shapes);
        line.above = Math.max(line.above, (ascent + 0.15) * formula.em - ABOVE * size);
        line.below = Math.max(line.below, (descent + 0.15) * formula.em - (LEADING - ABOVE) * size);
      }
      lines.push(line);
      line = empty();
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
          if (piece.formula) {
            if (line.width + piece.width > width && line.pieces.length > 0) endLine();
            put(piece);
            continue;
          }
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
      if (run.math === "display" && formulas[formulaKey(run)]) {
        // On a line of its own, in the middle.
        endWord();
        if (line.pieces.length > 0) endLine();
        pieces(run, size, width).forEach(put);
        line.center = true;
        endLine();
        continue;
      }
      if (run.math) {
        for (const piece of pieces(run, size, width)) {
          word.push(piece);
          wordWidth += piece.width;
        }
        continue;
      }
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
    // A paragraph that ends with a formula on its own line has nothing after it.
    if (line.pieces.length > 0 || lines.length === 0) endLine();
    return lines;
  }

  function drawLine(line: Line, left: number, width: number, align: Align, top: number) {
    const place = line.center ? "center" : align;
    let x =
      left +
      (place === "right" ? width - line.width : place === "center" ? (width - line.width) / 2 : 0);
    const base = top - line.size * ABOVE - line.above;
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
      if (piece.formula) drawFormula(piece.formula.shapes, x, base, piece.formula.em);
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
    const width = contentRight - left;
    const lines = wrap(runs, width, size);
    const heights = lines.map(lineHeight);
    // Two lines stay together, so a page never starts or ends with one line alone.
    if (lines.length > 1) makeRoom(heights[0] + heights[1]);
    lines.forEach((line, i) => {
      makeRoom(i === lines.length - 2 ? heights[i] + heights[i + 1] : heights[i]);
      drawLine(line, left, width, "left", y);
      y -= heights[i];
    });
  }

  // A formula's shapes, from MathJax's SVG, with its left end on the baseline at (x, base).
  function drawFormula(formula: Formula, x: number, base: number, em: number) {
    const s = em / 1000;
    // SVG points down and PDF up: this turns the SVG's units into the page's.
    const toPage: Matrix = [s, 0, 0, -s, x - s * formula.box[0], base];
    // pdf-lib turns paths and text the other way up, so they are turned back first.
    const flip: Matrix = [1, 0, 0, -1, 0, 0];
    const at = (matrix: Matrix, draw: () => void) => {
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(...multiply(multiply(toPage, matrix), flip)),
      );
      draw();
      page.pushOperators(popGraphicsState());
    };
    const onPage = (matrix: Matrix, px: number, py: number) => {
      const [a, b, c, d, e, f] = multiply(toPage, matrix);
      return [a * px + c * py + e, b * px + d * py + f] as const;
    };

    // What a shape takes from the shapes around it, as in SVG.
    type Paint = { fill: boolean; stroke: boolean; width: number; dash: number[]; round: boolean };
    const walk = (shape: Shape, outer: Matrix, inherited: Paint) => {
      const { attrs } = shape;
      const matrix = multiply(outer, readTransform(attrs.transform));
      const paint: Paint = {
        fill: attrs.fill ? attrs.fill !== "none" : inherited.fill,
        stroke: attrs.stroke ? attrs.stroke !== "none" : inherited.stroke,
        width: numberOf(attrs["stroke-width"], inherited.width),
        dash: attrs["stroke-dasharray"]
          ? attrs["stroke-dasharray"].split(/[\s,]+/).map(Number)
          : inherited.dash,
        round: attrs["stroke-linecap"] ? attrs["stroke-linecap"] === "round" : inherited.round,
      };
      const outline = paint.stroke && paint.width > 0;
      const path = (d: string, fill = paint.fill) =>
        at(matrix, () =>
          page.drawSvgPath(d, {
            x: 0,
            y: 0,
            color: fill ? BLACK : undefined,
            borderColor: outline ? BLACK : undefined,
            borderWidth: outline ? paint.width : undefined,
            borderDashArray: outline && paint.dash.length > 0 ? paint.dash : undefined,
            borderLineCap: paint.round ? LineCapStyle.Round : undefined,
          }),
        );
      switch (shape.tag) {
        case "g":
          shape.children?.forEach((child) => walk(child, matrix, paint));
          break;
        case "svg": {
          // Its box, cut to the size it is given, with the shapes inside stretched to fit.
          const [bx, by] = [numberOf(attrs.x), numberOf(attrs.y)];
          const [bw, bh] = [numberOf(attrs.width), numberOf(attrs.height)];
          const [vx, vy, vw, vh] = (attrs.viewBox ?? `0 0 ${bw} ${bh}`).split(/[\s,]+/).map(Number);
          if (!(bw > 0 && bh > 0 && vw > 0 && vh > 0)) break;
          const stretch = attrs.preserveAspectRatio === "none";
          const [sx, sy] = stretch
            ? [bw / vw, bh / vh]
            : [Math.min(bw / vw, bh / vh), Math.min(bw / vw, bh / vh)];
          const inside: Matrix = [sx, 0, 0, sy, bx + (bw - vw * sx) / 2 - vx * sx, by + (bh - vh * sy) / 2 - vy * sy];
          const corners = [
            onPage(matrix, bx, by),
            onPage(matrix, bx + bw, by),
            onPage(matrix, bx + bw, by + bh),
            onPage(matrix, bx, by + bh),
          ];
          page.pushOperators(
            pushGraphicsState(),
            moveTo(...corners[0]),
            ...corners.slice(1).map((corner) => lineTo(...corner)),
            closePath(),
            clip(),
            endPath(),
          );
          shape.children?.forEach((child) => walk(child, multiply(matrix, inside), paint));
          page.pushOperators(popGraphicsState());
          break;
        }
        case "path":
          if (attrs.d) path(attrs.d);
          break;
        case "rect": {
          const [rx, ry] = [numberOf(attrs.x), numberOf(attrs.y)];
          const [w, h] = [numberOf(attrs.width), numberOf(attrs.height)];
          path(`M${rx} ${ry}H${rx + w}V${ry + h}H${rx}Z`);
          break;
        }
        case "line":
          // A line has nothing to fill.
          if (outline) {
            path(
              `M${numberOf(attrs.x1)} ${numberOf(attrs.y1)}L${numberOf(attrs.x2)} ${numberOf(attrs.y2)}`,
              false,
            );
          }
          break;
        case "text": {
          const text = clean(shape.text ?? "");
          if (!text || !paint.fill) break;
          const italic = attrs["font-style"] === "italic";
          const bold = attrs["font-weight"] === "bold";
          const main =
            (bold ? (italic ? fonts.boldItalic : fonts.bold) : italic ? fonts.italic : undefined) ??
            fonts.regular;
          const font = [...text].every((char) => main.has(char.codePointAt(0)!))
            ? main
            : (fonts.symbols ?? main);
          for (const char of text) if (!font.has(char.codePointAt(0)!)) missing.add(char);
          at(matrix, () =>
            page.drawText(text, {
              x: numberOf(attrs.x),
              y: -numberOf(attrs.y),
              size: numberOf(attrs["font-size"], 1000),
              font: font.font,
              color: BLACK,
            }),
          );
        }
      }
    };
    // MathJax's outer group says to fill, with no outline.
    const start: Paint = { fill: true, stroke: false, width: 0, dash: [], round: false };
    formula.shapes.forEach((shape) => walk(shape, IDENTITY, start));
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
          const labels = block.items.map((item) => wrap([{ text: markOf(item) }], Infinity)[0]);
          const indent = Math.max(INDENT, ...labels.map((label) => label.width + 8));
          block.items.forEach((item, n) => {
            if (n > 0) gap(3);
            makeRoom(2 * SIZE * LEADING);
            // Level with the first line's baseline, which a tall formula pushes down.
            const first = item.blocks[0];
            const lower =
              first?.type === "paragraph"
                ? (wrap(first.runs, contentRight - left - indent)[0]?.above ?? 0)
                : 0;
            drawLine(labels[n], left, indent, "left", y - lower);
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
    const width = contentRight - left;
    for (const line of wrap(runs, width)) {
      makeRoom(lineHeight(line));
      drawLine(line, left, width, "center", y);
      y -= lineHeight(line);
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

    const tallest = (row: Line[][]) => Math.max(...row.map((lines) => lines.length));
    // Each line of a row is as tall as that line in its tallest cell, as with a formula.
    const heightsOf = (row: Line[][]) =>
      Array.from({ length: tallest(row) }, (_, i) =>
        Math.max(height, ...row.map((lines) => (lines[i] ? lineHeight(lines[i]) : 0))),
      );
    const sum = (list: number[]) => list.reduce((total, next) => total + next, 0);

    const drawRow = (row: Line[][], from: number, to: number) => {
      const heights = heightsOf(row);
      const rowHeight = sum(heights.slice(from, to)) + 2 * CELL;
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
            y - CELL - sum(heights.slice(from, from + i)),
          );
        });
        x += width;
      });
      y -= rowHeight;
    };

    const fits = (linesHeight: number) => y - (linesHeight + 2 * CELL) >= bottom;
    const wholePage = pageHeight - 2 * MARGIN;

    cells.forEach((row, n) => {
      const heights = heightsOf(row);
      const count = heights.length;
      const header = table.header && n > 0 ? cells[0] : undefined;
      const headerHeight = header ? sum(heightsOf(header)) + 2 * CELL : 0;
      const startPage = () => {
        newPage();
        // The column names again, as Word does, unless they fill the page.
        if (header && headerHeight < wholePage / 3) drawRow(header, 0, tallest(header));
      };
      // Keep the names of the columns with the first row.
      const withNext =
        table.header && n === 0 && cells[1] ? sum(heightsOf(cells[1]).slice(0, 3)) + height : 0;
      if (!fits(sum(heights) + withNext) && y < pageHeight - MARGIN) startPage();

      let from = 0;
      while (from < count) {
        // As many lines as fit, and at least one.
        let to = from + 1;
        while (to < count && fits(sum(heights.slice(from, to + 1)))) to++;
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
  formulas: Formulas,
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

  // A formula needs the letters MathJax left as text, or else what the user typed.
  const runs = blocks
    .flatMap((block) => runsIn(cleanBlock(block), hasImage))
    .flatMap((run) => {
      if (!run.math) return [run];
      const formula = formulas[formulaKey(run)];
      return formula ? textIn(formula.shapes) : [{ text: typedMath(run, true) }];
    });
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

// The letters MathJax could not draw as shapes, such as "ñ" in \text{}.
const textIn = (shapes: Shape[]): Run[] =>
  shapes.flatMap((shape) => [
    ...(shape.text ? [{ text: shape.text, italic: shape.attrs["font-style"] === "italic" }] : []),
    ...textIn(shape.children ?? []),
  ]);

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
        { text: markOf(item) },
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
  // A formula is kept exactly, since its text finds its drawing.
  const runs = (list: Run[]) =>
    list.map((run) => (run.math ? run : { ...run, text: clean(run.text) }));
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

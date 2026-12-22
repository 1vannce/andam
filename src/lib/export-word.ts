import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  type IParagraphOptions,
} from "docx";
import { columnWidths, markOf, typedMath, type Align, type Block, type Run } from "./document";
import type { FormulaPictures } from "./formula-image";
import { formulaKey } from "./formulas";
import type { Paper } from "./paper";
import { MISSING_PHOTO, fitPhoto, type PhotoImages } from "./photos";

// Loaded only when a download starts. See src/app/(app)/items/download.tsx.

// Word measures in twips: 1440 to an inch.
const SIZES: Record<Paper, { width: number; height: number }> = {
  a4: { width: 11906, height: 16838 },
  short: { width: 12240, height: 15840 },
};
const MARGIN = 1440;
const INDENT = 432;
const FONT = "Times New Roman";
// It has no tick boxes.
const BOX_FONT = "Segoe UI Symbol";
const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];
const ALIGN = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
} satisfies Record<Align, string>;

type Place = { width: number; indent: number; level: number };

export function toWord(
  blocks: Block[],
  paper: Paper,
  images: PhotoImages = new Map(),
  formulas: FormulaPictures = new Map(),
): Promise<Blob> {
  return Packer.toBlob(wordDocument(blocks, paper, images, formulas));
}

// Word sizes a picture in pixels at 96 to an inch: 15 twips each.
const PIXEL = 15;

export function wordDocument(
  blocks: Block[],
  paper: Paper,
  images: PhotoImages = new Map(),
  formulas: FormulaPictures = new Map(),
): Document {
  // Each numbered list gets its own numbering, so it starts at its own number.
  const numbering: { reference: string; start: number; mark: string; level: number }[] = [];
  const size = SIZES[paper];
  const children = draw(blocks, { width: size.width - 2 * MARGIN, indent: 0, level: 0 });

  function draw(list: Block[], place: Place): (Paragraph | Table)[] {
    return list.flatMap((block, i) => {
      const drawn = drawBlock(block, place);
      // Word joins two tables that touch, and a page cannot end with one.
      const afterTable = block.type === "table" && list[i + 1]?.type !== "paragraph";
      return afterTable ? [...drawn, new Paragraph({ spacing: { after: 0 } })] : drawn;
    });
  }

  function drawBlock(block: Block, place: Place): (Paragraph | Table)[] {
    const indent = place.indent ? { left: place.indent } : undefined;
    switch (block.type) {
      case "heading":
        return [
          new Paragraph({
            heading: HEADINGS[block.level - 1],
            keepNext: true,
            indent,
            children: textRuns(block.runs),
          }),
        ];
      case "paragraph":
        return [paragraph(block.runs, { indent })];
      case "code":
        return [paragraph([{ text: block.text, code: true }], { indent })];
      case "rule":
        return [
          new Paragraph({
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1, color: "808080" } },
          }),
        ];
      case "quote":
        return draw(block.blocks, { ...place, indent: place.indent + INDENT });
      case "list":
        return drawList(block, place);
      case "table":
        return [drawTable(block, place)];
      case "photo":
        return drawPhoto(block, place);
    }
  }

  function drawPhoto(photo: Extract<Block, { type: "photo" }>, place: Place) {
    const image = images.get(photo.fileId);
    const center = { alignment: AlignmentType.CENTER, indent: place.indent ? { left: place.indent } : undefined };
    const size = image &&
      fitPhoto(image, (place.width - place.indent) / PIXEL, ((SIZES[paper].height - 2 * MARGIN) * 0.6) / PIXEL);
    const picture =
      image && size
        ? new Paragraph({
            ...center,
            // The caption stays on the same page.
            keepNext: photo.caption.length > 0,
            spacing: { after: 60 },
            children: [
              new ImageRun({
                type: "jpg",
                data: image.bytes,
                transformation: { width: Math.round(size.width), height: Math.round(size.height) },
              }),
            ],
          })
        : paragraph([MISSING_PHOTO], center);
    return photo.caption.length > 0 ? [picture, paragraph(photo.caption, center)] : [picture];
  }

  function drawList(list: Extract<Block, { type: "list" }>, place: Place) {
    const left = place.indent + INDENT;
    const level = Math.min(place.level, 8);
    // Word counts for itself. When that would give other numbers, they are typed as text.
    const start = parseInt(list.items[0].label);
    const mark = list.items[0].label.slice(-1);
    const counts =
      list.ordered && list.items.every(({ label }, i) => label === `${start + i}${mark}`);
    const reference = `list-${numbering.length}`;
    if (counts) numbering.push({ reference, start, mark, level });

    return list.items.flatMap((item) => {
      const [first, ...rest] = item.blocks;
      const startsWithText = first?.type === "paragraph";
      const runs = startsWithText ? first.runs : [];
      const hanging = { left, hanging: INDENT };
      const options: IParagraphOptions =
        !list.ordered && item.ticked === undefined
          ? { bullet: { level }, indent: hanging }
          : counts
            ? { numbering: { reference, level }, indent: hanging }
            : { indent: hanging };
      // Word puts a "•" or a number that counts in front by itself. The rest is typed.
      const number = list.ordered && !counts ? item.label : "";
      // Word's own ticked box is a ☒. A phone or a Mac without the font draws ☑ as an emoji.
      const box =
        item.ticked === undefined ? "" : markOf({ ...item, label: "•" }).replace("☑", "☒");
      const front = [
        ...(number ? [new TextRun(`${number}${box ? " " : "\t"}`)] : []),
        ...(box ? [new TextRun({ text: `${box}${counts ? " " : "\t"}`, font: BOX_FONT })] : []),
      ];
      return [
        paragraph(runs, { ...options, spacing: { after: 60 } }, front),
        ...draw(startsWithText ? rest : item.blocks, {
          ...place,
          indent: left,
          level: place.level + 1,
        }),
      ];
    });
  }

  function drawTable(table: Extract<Block, { type: "table" }>, place: Place) {
    const rows = table.header ? [table.header, ...table.rows] : table.rows;
    const widths = columnWidths(rows, table.borders).map((share) =>
      Math.floor(share * (place.width - place.indent)),
    );
    const line = table.borders
      ? { style: BorderStyle.SINGLE, size: 4, color: "000000" }
      : { style: BorderStyle.NONE, size: 0, color: "auto" };
    return new Table({
      columnWidths: widths,
      indent: place.indent ? { size: place.indent, type: "dxa" } : undefined,
      borders: {
        top: line,
        bottom: line,
        left: line,
        right: line,
        insideHorizontal: line,
        insideVertical: line,
      },
      rows: rows.map(
        (row, y) =>
          new TableRow({
            tableHeader: Boolean(table.header) && y === 0,
            cantSplit: true,
            children: widths.map(
              (width, x) =>
                new TableCell({
                  width: { size: width, type: "dxa" },
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  children: [
                    paragraph(
                      (row[x] ?? []).map((run) =>
                        table.header && y === 0 ? { ...run, bold: true } : run,
                      ),
                      { alignment: ALIGN[table.align[x] ?? "left"], spacing: { after: 0 } },
                    ),
                  ],
                }),
            ),
          }),
      ),
    });
  }

  function paragraph(runs: Run[], options: IParagraphOptions = {}, before: TextRun[] = []) {
    // A formula on a line of its own is centered.
    const display = before.length === 0 && runs.length === 1 && runs[0].math === "display";
    return new Paragraph({
      ...(display && { alignment: AlignmentType.CENTER }),
      ...options,
      children: [...before, ...textRuns(runs)],
    });
  }

  function textRuns(runs: Run[]) {
    return runs.flatMap((run, i) => {
      if (run.math) {
        const picture = formulas.get(formulaKey(run));
        // A formula on its own line in the middle of a paragraph.
        const own = run.math === "display" && runs.length > 1;
        const drawn = picture
          ? new ImageRun({
              type: "svg",
              data: picture.svg,
              fallback: { type: "png", data: picture.png },
              transformation: { width: picture.width, height: picture.height },
              altText: { name: "Formula", description: run.text, title: "Formula" },
              // Its baseline on the line's, as on the page.
              run: { position: `${Number((-picture.descent).toFixed(2))}pt` },
            })
          : new TextRun({ text: typedMath(run, true), font: "Courier New" });
        return [
          ...(own && i > 0 ? [new TextRun({ break: 1 })] : []),
          drawn,
          ...(own && i < runs.length - 1 ? [new TextRun({ break: 1 })] : []),
        ];
      }
      return run.text.split("\n").map(
        (text, n) =>
          new TextRun({
            text,
            break: n > 0 ? 1 : undefined,
            bold: run.bold || run.blank,
            italics: run.italic,
            strike: run.strike,
            subScript: run.sub,
            superScript: run.sup,
            font: run.code ? "Courier New" : undefined,
            highlight: run.blank ? "yellow" : undefined,
          }),
      );
    });
  }

  const heading = (size: number) => ({
    run: { font: FONT, size, bold: true, color: "000000" },
    paragraph: { spacing: { before: 240, after: 120 } },
  });
  return new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 24 },
          paragraph: { spacing: { after: 140, line: 276 } },
        },
        heading1: heading(32),
        heading2: heading(28),
        heading3: heading(26),
        heading4: heading(24),
        heading5: heading(24),
        heading6: heading(24),
      },
    },
    numbering: {
      config: numbering.map(({ reference, start, mark, level }) => ({
        reference,
        levels: [{ level, format: LevelFormat.DECIMAL, text: `%${level + 1}${mark}`, start }],
      })),
    },
    sections: [
      {
        properties: {
          page: {
            size,
            margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
          },
        },
        children,
      },
    ],
  });
}

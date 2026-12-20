// Puts the pieces of text on a page back into lines by where they sit, since a PDF can
// draw a table one column at a time. No zod here: forms load it in the browser.

// `y` grows upwards, as in a PDF. `width` is left out where it is not known.
export type Piece = { str: string; x: number; y: number; fontSize: number; width?: number };
export type PageRow = { y: number; size: number; items: Piece[] };

// Pieces at about the same height are one row, top to bottom, each read left to right.
// A fee table beside a study load's subjects is left out.
export function pageRows(items: Piece[]): PageRow[] {
  const rows: PageRow[] = [];
  // Where a school prints the fees to the right of the subjects, its header says so.
  const section = items.find(({ str }) => str.trim().toUpperCase() === "SECTION");
  const fee =
    section &&
    items.find(
      ({ str, y }) => str.trim().toUpperCase() === "FEE" && Math.abs(y - section.y) <= 2,
    );
  for (const item of items) {
    if (!item.str.trim()) continue;
    if (fee && item.x >= fee.x - 2 && item.y <= fee.y + 2) continue;
    const row = rows.find(
      (r) => Math.abs(r.y - item.y) <= Math.max(2, Math.min(r.size, item.fontSize) / 2),
    );
    if (row) row.items.push(item);
    else rows.push({ y: item.y, size: item.fontSize, items: [item] });
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x);
  return rows.sort((a, b) => b.y - a.y);
}

export const itemsToLines = (pages: Piece[][]): string =>
  pages
    .map((items) =>
      pageRows(items)
        .map((row) => row.items.map(({ str }) => str.trim()).join(" "))
        .join("\n"),
    )
    .join("\n");

export type Cell = { text: string; x: number; end: number };

// A row's text, split where there is a gap of about three spaces or more, such as
// between two columns, or a line to write on.
export function cellsOf({ items, size }: PageRow): Cell[] {
  const cells: Cell[] = [];
  let open = false;
  for (const { str, x, width = 0 } of items) {
    // Where a part of this piece sits, taking its letters as equally wide.
    const at = (index: number) => x + (width * index) / Math.max(1, str.length);
    for (const match of str.matchAll(/\s{3,}|_{2,}|(?:(?!\s{3,}|_{2,})[\s\S])+/g)) {
      const text = match[0].replace(/\s+/g, " ");
      if (/^_{2,}|^\s{3,}/.test(match[0])) {
        open = false;
        continue;
      }
      if (!text.trim()) continue;
      const [start, end] = [at(match.index), at(match.index + match[0].length)];
      const last = cells.at(-1);
      if (last && open && (width === 0 || start - last.end <= Math.max(4, size * 0.8))) {
        last.text = `${last.text} ${text}`.replace(/\s+/g, " ").trim();
        last.end = end;
      } else {
        cells.push({ text: text.trim(), x: start, end });
      }
      open = true;
    }
  }
  return cells;
}

import { pageRows, type Piece } from "./page-lines";

// Turns the words read from a photo into pieces of a page, like the ones a PDF gives.

type Box = { x0: number; y0: number; x1: number; y1: number };
type Word = { text: string; confidence: number; bbox: Box };
// The part of Tesseract's result that is used.
export type ReadBlock = {
  paragraphs: { lines: { words: Word[]; bbox: Box; baseline: Box }[] }[];
};

// Below this, a "word" is mostly a smudge or the edge of the table.
const MIN_CONFIDENCE = 30;

const DAYS =
  /^(?:(?:Mon|MON|Tue|TUE|Tu|TU|Wed|WED|Thu|THU|Th|TH|Fri|FRI|Sat|SAT|Sa|SA|Sun|SUN|Su|SU|M|T|W|F|S)\/?)+$/;
const HOUR = "(1[0-2]|0?[1-9])";
const MINUTES = "([0-5][05])";
// A class time whose small dots were lost: "7.30-9.00 AM", "900-10 30 AM", "100230PM".
const LOST_DOTS = new RegExp(
  `^${HOUR}[.:;, ]*${MINUTES}\\s*[-–—~]*\\s*${HOUR}[.:;, ]*${MINUTES}\\s*([AP]M|NN)$`,
  "i",
);

// Puts back what is easily lost in a class time or units. Anything else stays as read,
// and the user checks every row.
function mend(row: Piece[]): Piece[] {
  const mended: Piece[] = [];
  for (let i = 0; i < row.length; i++) {
    const join = (count: number) =>
      row
        .slice(i, i + count)
        .map(({ str }) => str)
        .join(" ");
    const over = (count: number, str: string): Piece => {
      const last = row[i + count - 1];
      return { ...row[i], str, width: last.x + (last.width ?? 0) - row[i].x };
    };
    const count = [5, 4, 3, 2, 1].find(
      (count) => i + count <= row.length && LOST_DOTS.test(join(count)),
    );
    if (count) {
      const [, from, fromMinutes, to, toMinutes, half] = join(count).match(LOST_DOTS)!;
      const time = `${from}:${fromMinutes}-${to}:${toMinutes} ${half.toUpperCase()}`;
      mended.push(over(count, time));
      i += count - 1;
      continue;
    }
    // "30" or "3 0" just before the days is 3.0 units.
    const units = /^([1-6]) ?0$/;
    const size = [2, 1].find(
      (size) => units.test(join(size)) && DAYS.test(row[i + size]?.str ?? ""),
    );
    if (size) {
      mended.push(over(size, `${join(size)[0]}.0`));
      i += size - 1;
      continue;
    }
    mended.push(row[i]);
  }
  return mended;
}

export function piecesOf(blocks: ReadBlock[]): Piece[] {
  const pieces = blocks.flatMap(({ paragraphs }) =>
    paragraphs.flatMap(({ lines }) =>
      lines.flatMap(({ words, bbox, baseline }) =>
        words.flatMap(({ text, confidence, bbox: { x0, x1 } }): Piece[] => {
          // What is left of a table's line, at either end of a word.
          const str = text.replace(/^[|[\]{}!_~«»]+|[|[\]{}_~«»]+$/g, "");
          if (confidence < MIN_CONFIDENCE || !/[\p{L}\p{N}:&]/u.test(str)) return [];
          // A photo counts down from the top, and a page up from the bottom.
          const y = -(baseline.y0 + baseline.y1) / 2;
          return [{ str, x: x0, y, width: x1 - x0, fontSize: bbox.y1 - bbox.y0 }];
        }),
      ),
    ),
  );
  return pageRows(pieces).flatMap(({ items }) => mend(items));
}

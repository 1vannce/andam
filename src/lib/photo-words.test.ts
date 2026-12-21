import { expect, test } from "vitest";
import { itemsToLines } from "./page-lines";
import { piecesOf, type ReadBlock } from "./photo-words";
import { parseStudyLoad } from "./study-load";

// Lines as the reader gives them: words with a wide gap where there is a tab.
const read = (...lines: string[]): ReadBlock[] => [
  {
    paragraphs: lines.map((line, n) => {
      const y = 100 + n * 60;
      let x = 50;
      const words = line.split(/(?=[ \t])/).map((part) => {
        x += part.startsWith("\t") ? 80 : 10;
        const text = part.trim();
        const bbox = { x0: x, y0: y, x1: x + text.length * 18, y1: y + 30 };
        x = bbox.x1;
        return { text, confidence: text === "smudge" ? 12 : 90, bbox };
      });
      const bbox = { x0: 50, y0: y, x1: x, y1: y + 30 };
      return { lines: [{ words, bbox, baseline: { ...bbox, y0: y + 30 } }] };
    }),
  },
];
const linesOf = (...lines: string[]) => itemsToLines([piecesOf(read(...lines))]).split("\n");

test("keeps the lines in order, and leaves out smudges and what is left of table lines", () => {
  expect(linesOf("First line", "|IT\t[Second] smudge | —")).toEqual(["First line", "IT Second"]);
});

test("puts back the dots lost in a class time and in units", () => {
  const time = (line: string) => linesOf(line)[0];
  for (const lost of ["7.30-9.00 AM", "730-900 AM", "7 30-9 00 AM", "730900AM", "7:30 - 9:00 AM"]) {
    expect(time(lost), lost).toBe("7:30-9:00 AM");
  }
  expect(time("1030-1200 PM")).toBe("10:30-12:00 PM");
  expect(time("Networking 30 MW")).toBe("Networking 3.0 MW");
  expect(time("Networking 3 0 TTh")).toBe("Networking 3.0 TTh");
  expect(time("Networking 30 TTH")).toBe("Networking 3.0 TTH");
});

test("leaves other numbers as they were read", () => {
  for (const line of ["IT 316 Grade 30 students", "Room 1030", "2020-98765", "7:30-9:00"]) {
    expect(linesOf(line)).toEqual([line]);
  }
});

test("gives lines the study load reader understands", () => {
  const pieces = piecesOf(
    read("IT 316\tSystems Integration\t30\tMW\t730-9.00 AM\tNGE 301", "GE 101\tEthics\t3.0\tF"),
  );
  expect(parseStudyLoad(itemsToLines([pieces]))[0]).toEqual({
    code: "IT 316",
    name: "Systems Integration",
    units: "3.0",
    meetings: [{ days: "MW", time: "7:30-9:00 AM", room: "NGE 301" }],
  });
});

import { expect, test } from "vitest";
import { readCards } from "./cards";

test("reads each row under the header as a card", () => {
  const text = [
    "# Cells",
    "",
    "## Cards",
    "",
    "| Front | Back |",
    "| --- | :---: |",
    "| Cell | The smallest unit of life. |",
    "| What does the nucleus hold? | The cell's DNA. |",
  ].join("\n");
  expect(readCards(text)).toEqual([
    { front: "Cell", back: "The smallest unit of life." },
    { front: "What does the nucleus hold?", back: "The cell's DNA." },
  ]);
});

test("skips a header in any language, and takes the last two of more columns", () => {
  const text = "| # | Atubangan | Likod |\n|-|-|-|\n| 1 | Atom | Gamay nga bahin |";
  expect(readCards(text)).toEqual([{ front: "Atom", back: "Gamay nga bahin" }]);
});

test("keeps an escaped | inside a cell and skips rows with an empty side", () => {
  const text = "| F | B |\n|---|---|\n| a \\| b | c |\n|  | no front |\n| no back | |\nplain line";
  expect(readCards(text)).toEqual([{ front: "a | b", back: "c" }]);
});

test("finds no cards in text with no table", () => {
  expect(readCards("Just notes.\n- one\n- two\n| not | a table |")).toEqual([]);
});

test("a | inside a formula does not split the card", () => {
  const text = "| F | B |\n|---|---|\n| $P(A|B)$ | Chance of A given B |";
  expect(readCards(text)).toEqual([{ front: "$P(A|B)$", back: "Chance of A given B" }]);
});

test("a | inside a formula written as code does not split the card", () => {
  const text = "| F | B |\n|---|---|\n| `$ P(A|B) $` | `$v$` and `code` |";
  expect(readCards(text)).toEqual([{ front: "`$ P(A|B) $`", back: "`$v$` and `code`" }]);
});

test("shows a repeated card once, also from a second table", () => {
  const text = [
    "| F | B |",
    "|---|---|",
    "| What is a cell? | The smallest unit of life. |",
    "| what is a  cell | the smallest unit of life |",
    "| What is a cell? | It has a membrane. |",
    "| What holds the DNA? | The smallest unit of life. |",
    "| 5! | A factorial. |",
    "| 5 | A factorial. |",
    "",
    "| F | B |",
    "|---|---|",
    "| What is a cell? | The smallest unit of life. |",
  ].join("\n");
  expect(readCards(text)).toEqual([
    { front: "What is a cell?", back: "The smallest unit of life." },
    { front: "What is a cell?", back: "It has a membrane." },
    { front: "What holds the DNA?", back: "The smallest unit of life." },
    { front: "5!", back: "A factorial." },
    { front: "5", back: "A factorial." },
  ]);
});

import { expect, test } from "vitest";
import { readCards } from "./cards";

test("reads each row of the Front and Back table as a card", () => {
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

test("keeps an escaped | inside a cell and skips rows with an empty side", () => {
  const text = "| a \\| b | c |\n|  | no front |\n| no back | |\nplain line";
  expect(readCards(text)).toEqual([{ front: "a | b", back: "c" }]);
});

test("finds no cards in text with no table", () => {
  expect(readCards("Just notes.\n- one\n- two")).toEqual([]);
});

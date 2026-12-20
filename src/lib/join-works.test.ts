import { expect, test } from "vitest";
import { plainText, type Block } from "./document";
import { joinWorks } from "./join-works";
import { NO_SAVED_PARTS } from "./saved-details";

const piece = (text: string) => ({ text, parts: [], photos: [], saved: NO_SAVED_PARTS });
const words = (blocks: Block[]) =>
  blocks.map((block) =>
    block.type === "rule" ? "---" : "runs" in block ? plainText(block.runs) : block.type,
  );

test("joins the works in the order given, with one line between two works", () => {
  const blocks = joinWorks([piece("# Part two\n\nSecond."), piece("# Part one\n\nFirst.")]);
  expect(words(blocks)).toEqual(["Part two", "Second.", "---", "Part one", "First."]);
});

test("one work is laid out as on its own, with no line", () => {
  expect(words(joinWorks([piece("Only this.")]))).toEqual(["Only this."]);
  expect(joinWorks([])).toEqual([]);
});

test("keeps each work's saved parts around that work only", () => {
  const saved = {
    top: [{ type: "paragraph" as const, runs: [{ text: "Header" }] }],
    bottom: [],
  };
  const blocks = joinWorks([{ ...piece("Mine."), saved }, piece("Other.")]);
  expect(words(blocks)).toEqual(["Header", "Mine.", "---", "Other."]);
});

import { expect, test } from "vitest";
import { DOT, INK, SUBJECT_COLORS, nextColor, paper } from "./subject-colors";

test("every color has a dot, an icon color and a paper", () => {
  for (const color of SUBJECT_COLORS) {
    expect(DOT[color]).toBe(`bg-subject-${color}`);
    expect(INK[color]).toBe(`text-subject-${color}`);
    expect(paper(color).split(" ")).toContain(`bg-paper-${color}`);
  }
  expect(paper(null).split(" ")).toContain("bg-paper-gray");
});

test("the next color is the one the fewest subjects use, in order", () => {
  expect(nextColor([])).toBe("red");
  expect(nextColor(["red", null])).toBe("orange");
  expect(nextColor([...SUBJECT_COLORS])).toBe("red");
  expect(nextColor([...SUBJECT_COLORS, "red", "orange"])).toBe("yellow");
});

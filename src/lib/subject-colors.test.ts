import { expect, test } from "vitest";
import { DOT, STRIPE, SUBJECT_COLORS, nextColor } from "./subject-colors";

test("every color has a dot and a stripe", () => {
  for (const color of SUBJECT_COLORS) {
    expect(DOT[color]).toBe(`bg-subject-${color}`);
    expect(STRIPE[color]).toBe(`border-subject-${color}`);
  }
});

test("the next color is the one the fewest subjects use, in order", () => {
  expect(nextColor([])).toBe("red");
  expect(nextColor(["red", null])).toBe("orange");
  expect(nextColor([...SUBJECT_COLORS])).toBe("red");
  expect(nextColor([...SUBJECT_COLORS, "red", "orange"])).toBe("yellow");
});

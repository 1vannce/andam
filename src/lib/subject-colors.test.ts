import { expect, test } from "vitest";
import { DOT, STRIPE, SUBJECT_COLORS, isSubjectColor, nextColor } from "./subject-colors";

test("every color has a dot and a stripe", () => {
  for (const color of SUBJECT_COLORS) {
    expect(DOT[color]).toMatch(/^bg-/);
    expect(STRIPE[color]).toMatch(/^border-/);
  }
});

test("the next color is the one the fewest subjects use, in order", () => {
  expect(nextColor([])).toBe("red");
  expect(nextColor(["red", null])).toBe("orange");
  expect(nextColor([...SUBJECT_COLORS])).toBe("red");
  expect(nextColor([...SUBJECT_COLORS, "red", "orange"])).toBe("yellow");
});

test("only the eight colors count as subject colors", () => {
  expect(isSubjectColor("teal")).toBe(true);
  expect(isSubjectColor("gold")).toBe(false);
  expect(isSubjectColor(null)).toBe(false);
});

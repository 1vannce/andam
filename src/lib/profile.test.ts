import { expect, test, vi } from "vitest";
import { firstName } from "./profile";

vi.mock("@/db");

test.each([
  ["Ana Maria Cruz", "Ana"],
  ["  Ana\tCruz ", "Ana"],
  ["Ana", "Ana"],
  ["Niña-Mae Dela Peña", "Niña-Mae"],
  ["   ", null],
  ["", null],
  [null, null],
  [undefined, null],
])("the first name in %j is %j", (name, first) => {
  expect(firstName(name)).toBe(first);
});

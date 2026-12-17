import { expect, test } from "vitest";
import { isAllowedEmail } from "./allowlist";

const LIST = "ana@example.com, Ben@Example.com ";

test("lets in emails on the list, ignoring case and spaces", () => {
  expect(isAllowedEmail("ana@example.com", LIST)).toBe(true);
  expect(isAllowedEmail(" ANA@example.com ", LIST)).toBe(true);
  expect(isAllowedEmail("ben@example.com", LIST)).toBe(true);
});

test("refuses everyone else, including near matches", () => {
  for (const email of [
    "cara@example.com",
    "ana@example.com.ph",
    "xana@example.com",
    "example.com",
    "ana@example.com, Ben@Example.com",
    "",
  ]) {
    expect(isAllowedEmail(email, LIST)).toBe(false);
  }
});

test("an empty or missing list refuses everyone", () => {
  for (const list of [undefined, "", "  ", ",", " , ,"]) {
    expect(isAllowedEmail("ana@example.com", list)).toBe(false);
    expect(isAllowedEmail("", list)).toBe(false);
    expect(isAllowedEmail(" ", list)).toBe(false);
  }
});

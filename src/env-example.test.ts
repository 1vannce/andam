import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// .env.example is committed, so it may only hold key names, never values.
test(".env.example has key names only", () => {
  const lines = readFileSync(".env.example", "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "" && !line.startsWith("#"));

  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    expect(line).toMatch(/^[A-Z][A-Z0-9_]*=$/);
  }
});

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { OWN_KIND, STARTING_FORMATS } from "../lib/template-sections";
import { en } from "../lib/text/en";
import { NOTE_KIND } from "../lib/work";
import { MODULES, moduleOf, workViewFor } from ".";

const kinds = STARTING_FORMATS.map(({ kind }) => kind);

test("every format a module holds is a starting format", () => {
  for (const entry of MODULES) {
    for (const kind of entry.formats) expect(kinds, entry.id).toContain(kind);
    expect(en[entry.name]).toBeTruthy();
    expect(en[entry.about]).toBeTruthy();
  }
});

// A note the user wrote is saved work with a kind of its own.
test("no format has the kind of a note", () => {
  expect([...kinds, OWN_KIND]).not.toContain(NOTE_KIND);
  expect(moduleOf(NOTE_KIND)).toBeUndefined();
});

test("a format belongs to one module at most", () => {
  const all = MODULES.flatMap(({ formats }) => formats);
  expect(new Set(all).size).toBe(all.length);
  expect(moduleOf("flashcards")?.id).toBe("study");
  expect(moduleOf("letter")?.id).toBe("writing");
  expect(moduleOf("teacher-test")?.id).toBe("teaching");
  expect(moduleOf("peer-rating")?.id).toBe("group");
  expect(moduleOf("observation-log")?.id).toBe("research");
  expect(moduleOf("plates-list")?.id).toBe("engineering");
  expect(moduleOf("journal-entries")?.id).toBe("business");
  expect(moduleOf("practicum-report")?.id).toBe("business");
  expect(moduleOf("lab-worksheet")).toBeUndefined();
});

test("each module has its own color", () => {
  const colors = MODULES.map(({ color }) => color);
  expect(new Set(colors).size).toBe(colors.length);
});

test("study formats have their own way to use saved work", () => {
  expect(workViewFor("flashcards")).toBeDefined();
  expect(workViewFor("quiz")).toBeDefined();
  // Notes and a reviewer can be made into flashcards or a quiz.
  expect(workViewFor("reviewer")).toBeDefined();
  expect(workViewFor("simple-notes")).toBeDefined();
  // So can a note the user wrote, which has a kind but no format.
  expect(workViewFor(NOTE_KIND)).toBeDefined();
  expect(workViewFor("letter")).toBeUndefined();
  expect(workViewFor(undefined)).toBeUndefined();
});

// The core never imports a module, so a module can be left out without breaking it.
test("the core does not import modules", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });
  for (const dir of ["src/lib", "src/db", "src/components"]) {
    for (const file of files(dir).filter((f) => /\.tsx?$/.test(f))) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/from ["'](@\/modules|.*\/modules)/);
    }
  }
});

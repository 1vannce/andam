import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DrizzleQueryError } from "drizzle-orm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { describeError } from "./describe-error";
import { readSeedFiles } from "./seed-files";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "andam-seed-"));
  copyFileSync("seed/templates.json", join(folder, "templates.json"));
  copyFileSync("seed/example.json", join(folder, "example.json"));
});
afterEach(() => rmSync(folder, { recursive: true }));

const writePrivate = (text: string) =>
  writeFileSync(join(folder, "private.json"), text);

test("uses the made-up example when there is no private file", () => {
  const { source, people } = readSeedFiles(folder);
  expect(source).toBe(join(folder, "example.json"));
  expect(people.every((p) => p.email.endsWith("@example.com"))).toBe(true);
});

test("prefers the private file and cleans up its emails", () => {
  writePrivate(
    JSON.stringify({
      people: [{ email: " Me@Example.com ", name: "Me", spaces: [] }],
    }),
  );
  const { source, people } = readSeedFiles(folder);
  expect(source).toBe(join(folder, "private.json"));
  expect(people[0].email).toBe("me@example.com");
});

test("refuses bad files without repeating their private values", () => {
  writePrivate('{ "people": [ secret-name ');
  expect(() => readSeedFiles(folder)).toThrow("is not valid JSON");

  const twice = { email: "secret@example.com", name: "Secret", spaces: [] };
  writePrivate(
    JSON.stringify({ people: [twice, { ...twice, email: "SECRET@example.com" }] }),
  );
  expect(() => readSeedFiles(folder)).toThrow(/people: custom/);
  expect(() => readSeedFiles(folder)).not.toThrow(/secret/i);
});

test("database errors are reduced to their code", () => {
  const cause = Object.assign(new Error("secret host"), { code: "23505" });
  const error = new DrizzleQueryError("insert", ["secret@example.com"], cause);
  expect(describeError(error)).toBe("Error code 23505");
  expect(describeError(cause)).toBe("Error code 23505");
  expect(describeError(new DrizzleQueryError("insert", ["secret"]))).toBe(
    "Database error with no code",
  );
});

// seed/templates.json is written by hand from docs/formats.md. This keeps them in step.
test("the templates match docs/formats.md", () => {
  const plain = (text: string) =>
    text.replace(/[*`]/g, "").replace(/\s+/g, " ").toLowerCase();
  const formats = plain(readFileSync("docs/formats.md", "utf8"));
  const { templates } = readSeedFiles(folder);

  expect(templates.map((t) => t.kind)).toEqual([
    "lab-worksheet",
    "physics-solution",
  ]);
  for (const template of templates) {
    for (const rule of template.rules) expect(formats).toContain(plain(rule));
    for (const { title } of template.sections) {
      expect(formats).toContain(`${plain(title)}:`);
    }
  }
  const dataTables = templates[0].sections.find((s) => s.title === "Data tables");
  expect(dataTables?.leaveBlank).toBe(true);
  expect(formats).toContain(plain(dataTables!.instructions));
});

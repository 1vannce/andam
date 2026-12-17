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
    "lesson-plan",
    "module",
  ]);
  for (const template of templates) {
    for (const rule of template.rules) expect(formats).toContain(plain(rule));
    for (const { title } of template.sections) {
      // These two formats label their parts with a colon.
      const hasColon = ["lab-worksheet", "physics-solution"].includes(template.kind);
      const label = hasColon ? `${title}:` : title;
      expect(formats).toContain(plain(label));
    }
  }
  const dataTables = templates[0].sections.find((s) => s.title === "Data tables");
  expect(dataTables?.leaveBlank).toBe(true);
  expect(formats).toContain(plain(dataTables!.instructions));

  // The other way around: every line of the format reaches the template.
  const headings = { "lesson-plan": "## 3. Lesson plan", module: "## 4. Module" };
  for (const [kind, heading] of Object.entries(headings)) {
    const { sections, rules } = templates.find((t) => t.kind === kind)!;
    const all = plain(
      [...sections.map((s) => s.instructions), ...rules].join(" "),
    );
    const bullets = readFileSync("docs/formats.md", "utf8")
      .split(heading)[1]
      .split("\n## ")[0]
      .split(/\r?\n/)
      .filter((line) => line.startsWith("- ") && !line.includes("in order:"));
    expect(bullets.length).toBeGreaterThan(4);
    for (const bullet of bullets) {
      // "**Objectives:** exactly one" is the instruction of that part, with no label.
      const text = plain(bullet.slice(2));
      const withoutLabel = plain(bullet.replace(/^- (\*\*.+?\*\* )?/, ""));
      expect(all.includes(text) || all.includes(withoutLabel), text).toBe(true);
    }
  }
});

test("the lesson plan and the module keep their parts in order", () => {
  const { templates } = readSeedFiles(folder);
  const [plan, module_] = ["lesson-plan", "module"].map(
    (kind) => templates.find((t) => t.kind === kind)!,
  );
  expect(plan.sections.map((s) => s.title)).toEqual([
    "Letterhead and footer",
    "Objectives",
    "Subject Matter",
    "Procedure",
    "Evaluation",
    "Assignment",
    "Prepared by",
  ]);
  expect(module_.sections.map((s) => s.title)).toEqual([
    "Unit title",
    "Lesson title",
    "Learning Objectives",
    "Pre-test / Introductory activity",
    "Lesson Proper",
    "Post-test",
    "Answer Keys",
  ]);
  // Only the user can supply these.
  const blanks = [...plan.sections, ...module_.sections].filter((s) => s.leaveBlank);
  expect(blanks.map((s) => s.title)).toEqual(["Letterhead and footer", "Prepared by"]);
});

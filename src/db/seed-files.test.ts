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

// The packs in seed/packs/ are written by hand from docs/formats.md. This keeps them in step.
test("the templates match docs/formats.md", () => {
  const plain = (text: string) =>
    text.replace(/[*`]/g, "").replace(/\s+/g, " ").toLowerCase();
  const formats = plain(readFileSync("docs/formats.md", "utf8"));
  const { templates } = readSeedFiles(folder);

  const kinds = [
    "lab-worksheet",
    "calculations",
    "lesson-plan",
    "module",
    "dlp-5e",
    "lesson-plan-ilaw",
    "simple-notes",
    "letter",
    "script",
    "reviewer",
    "quiz",
    "flashcards",
    "answer-cleanup",
    "teacher-test",
    "peer-rating",
    "research-outline",
    "consent-letter",
    "observation-log",
    "reflection-journal",
    "field-study-log",
    "practice-teaching-log",
    "networking-lab",
    "programming-activity",
    "database-design",
    "use-case-document",
    "system-flow",
    "test-checklist",
    "engineering-problem-solution",
    "engineering-lab-report",
    "design-report",
    "plates-list",
    "journal-entries",
    "accounting-worksheet",
    "financial-statements",
    "accounting-case-analysis",
    "income-tax-computation",
    "business-case-analysis",
    "marketing-plan",
    "feasibility-plan",
    "practicum-report",
    // For work after school.
    "parent-letter",
    "class-record",
    "readme-file",
    "pull-request",
    "work-ticket",
    "bank-reconciliation",
    "audit-memo",
    "work-report",
    "business-proposal",
    "meeting-minutes",
    "client-email",
    "computation-sheet",
    "site-report",
  ];
  expect(templates.map((t) => t.kind).sort()).toEqual(kinds.sort());
  const calculations = templates.find((t) => t.kind === "calculations")!;
  expect(calculations.sections.map((s) => s.title)).toEqual([
    "Given",
    "What is asked",
    "Formula",
    "Derivation",
    "Solution",
    "Answer",
  ]);
  for (const template of templates) {
    for (const rule of template.rules) expect(formats).toContain(plain(rule));
    for (const { title } of template.sections) {
      // These two formats label their parts with a colon.
      const hasColon = ["lab-worksheet", "calculations"].includes(template.kind);
      const label = hasColon ? `${title}:` : title;
      expect(formats).toContain(plain(label));
    }
  }
  const dataTables = templates
    .find((t) => t.kind === "lab-worksheet")!
    .sections.find((s) => s.title === "Data tables");
  expect(dataTables?.blank).toBe("result");
  expect(formats).toContain(plain(dataTables!.instructions));

  // The other way around: every line of the format reaches the template.
  const headings = {
    "lesson-plan": "## 3. Lesson plan",
    module: "## 4. Module",
    "dlp-5e": "## 5. Daily lesson plan",
    "lesson-plan-ilaw": "## 6. Lesson plan (ILAW)",
    "simple-notes": "## 7. Simple notes",
    letter: "## 8. Letter",
    script: "## 9. Script",
    reviewer: "## 10. Reviewer",
    quiz: "## 11. Quiz with answer key",
    flashcards: "## 12. Flashcards",
    "answer-cleanup": "## 13. Answer cleanup",
    "teacher-test": "## 14. Teacher-made test",
    "peer-rating": "## 15. Peer rating sheet",
    "research-outline": "## 16. Research outline",
    "consent-letter": "## 17. Consent and permission letter",
    "observation-log": "## 18. Observation log",
    "reflection-journal": "## 19. Reflection journal",
    "field-study-log": "## 20. Field study log",
    "practice-teaching-log": "## 21. Practice teaching log",
    "networking-lab": "## 22. Networking lab",
    "programming-activity": "## 23. Programming activity",
    "database-design": "## 24. Database design",
    "use-case-document": "## 25. Use case document",
    "system-flow": "## 26. System flow",
    "test-checklist": "## 27. Test checklist",
    "engineering-problem-solution": "## 28. Engineering problem solution",
    "engineering-lab-report": "## 29. Engineering laboratory report",
    "design-report": "## 30. Engineering design report",
    "plates-list": "## 31. Plates list",
    "journal-entries": "## 32. Journal entry solutions",
    "accounting-worksheet": "## 33. Worksheet and T-accounts",
    "financial-statements": "## 34. Financial statements",
    "accounting-case-analysis": "## 35. Accounting case analysis",
    "income-tax-computation": "## 36. Income tax computation",
    "business-case-analysis": "## 37. Business case analysis",
    "marketing-plan": "## 38. Marketing plan",
    "feasibility-plan": "## 39. Business or feasibility plan",
    "practicum-report": "## 40. Practicum report",
  };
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

test("the lesson plans and the module keep their parts in order", () => {
  const { templates } = readSeedFiles(folder);
  const [plan, module_, dlp, ilaw, notes] = [
    "lesson-plan",
    "module",
    "dlp-5e",
    "lesson-plan-ilaw",
    "simple-notes",
  ].map(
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
  expect(dlp.sections.map((s) => s.title)).toEqual([
    "Header",
    "Engage",
    "Explore",
    "Explain",
    "Elaborate",
    "Evaluate",
  ]);
  expect(ilaw.sections.map((s) => s.title)).toEqual([
    "Header",
    "Intentions",
    "Learning Experience",
    "Assessing Learning",
    "Ways Forward",
  ]);
  expect(notes.sections.map((s) => s.title)).toEqual([
    "Topic",
    "Key ideas",
    "Explained simply",
    "Examples",
    "Quick check",
  ]);
  expect(
    templates.find((t) => t.kind === "letter")!.sections.map((s) => s.title),
  ).toEqual([
    "Date and recipient",
    "Salutation",
    "Body",
    "Closing",
  ]);
  expect(
    templates.find((t) => t.kind === "script")!.sections.map((s) => s.title),
  ).toEqual([
    "Title",
    "Speakers",
    "Opening",
    "Main part",
    "Closing",
  ]);
  expect(
    templates.find((t) => t.kind === "reviewer")!.sections.map((s) => s.title),
  ).toEqual([
    "Coverage",
    "Key terms",
    "Key points",
    "Practice questions",
    "Answer key",
  ]);
  expect(
    templates.find((t) => t.kind === "quiz")!.sections.map((s) => s.title),
  ).toEqual([
    "Title",
    "Directions",
    "Test items",
    "Answer key",
  ]);
  expect(
    templates.find((t) => t.kind === "flashcards")!.sections.map((s) => s.title),
  ).toEqual([
    "Topic",
    "Cards",
  ]);
  expect(
    templates.find((t) => t.kind === "answer-cleanup")!.sections.map((s) => s.title),
  ).toEqual([
    "Cleaned answer",
    "Changes",
  ]);
  expect(
    templates.find((t) => t.kind === "teacher-test")!.sections.map((s) => s.title),
  ).toEqual([
    "Learner lines",
    "Directions",
    "Test",
    "Answer key",
    "Table of specifications",
  ]);
  expect(
    templates.find((t) => t.kind === "peer-rating")!.sections.map((s) => s.title),
  ).toEqual([
    "Title",
    "Directions",
    "Criteria",
    "Rating table",
    "Comments",
  ]);
});

test("each template marks the parts only the user can supply, by kind", () => {
  const { templates } = readSeedFiles(folder);
  const blanks = Object.fromEntries(
    templates.map(({ kind, sections }) => [
      kind,
      sections.flatMap(({ title, blank }) => (blank ? [[title, blank]] : [])),
    ]),
  );
  expect(blanks).toEqual({
    // For work after school.
    "parent-letter": [],
    "class-record": [
      ["Scores", "result"],
    ],
    "readme-file": [
      ["Screenshots", "file"],
      ["My part in it", "result"],
    ],
    "pull-request": [
      ["How it was tested", "result"],
      ["Screenshots", "file"],
    ],
    "work-ticket": [
      ["Evidence", "file"],
    ],
    "bank-reconciliation": [],
    "audit-memo": [
      ["Work done", "result"],
    ],
    "work-report": [
      ["Data", "result"],
    ],
    "business-proposal": [
      ["Price and terms", "result"],
    ],
    "meeting-minutes": [],
    "client-email": [],
    "computation-sheet": [
      ["Design data", "result"],
      ["Sketch", "file"],
    ],
    "site-report": [
      ["Report details", "result"],
      ["People and equipment", "result"],
      ["Materials", "result"],
      ["Site photos", "file"],
    ],
    "lab-worksheet": [
      ["Header", "saved"],
      ["Figures", "file"],
      ["Data tables", "result"],
      ["Documentation", "file"],
    ],
    calculations: [],
    "lesson-plan": [
      ["Letterhead and footer", "saved"],
      ["Prepared by", "saved"],
    ],
    module: [],
    "dlp-5e": [["Header", "saved"]],
    "lesson-plan-ilaw": [["Header", "saved"]],
    "simple-notes": [],
    letter: [],
    script: [],
    reviewer: [],
    quiz: [],
    flashcards: [],
    "answer-cleanup": [],
    "teacher-test": [],
    "peer-rating": [],
    "research-outline": [],
    "consent-letter": [],
    "observation-log": [],
    "reflection-journal": [],
    "field-study-log": [],
    "practice-teaching-log": [],
    "networking-lab": [["Header", "saved"], ["Test results", "result"], ["Screenshots", "file"]],
    "programming-activity": [["Header", "saved"], ["Sample output", "file"]],
    "database-design": [["Header", "saved"], ["Diagram", "file"]],
    "use-case-document": [["Diagram", "file"]],
    "system-flow": [["Flowcharts", "file"]],
    "test-checklist": [],
    "engineering-problem-solution": [["Header", "saved"], ["Figures", "file"]],
    "engineering-lab-report": [
      ["Header", "saved"],
      ["Data and results", "result"],
      ["Photos", "file"],
    ],
    "design-report": [["Header", "saved"], ["Drawings", "file"], ["Test results", "result"]],
    "plates-list": [["Header", "saved"], ["Plates", "file"]],
    "journal-entries": [["Header", "saved"]],
    "accounting-worksheet": [["Header", "saved"]],
    "financial-statements": [["Header", "saved"]],
    "accounting-case-analysis": [["Header", "saved"]],
    "income-tax-computation": [["Header", "saved"]],
    "business-case-analysis": [["Header", "saved"]],
    "marketing-plan": [["Header", "saved"], ["Market research", "result"]],
    "feasibility-plan": [
      ["Header", "saved"],
      ["Survey results", "result"],
      ["Attachments", "file"],
    ],
    "practicum-report": [
      ["Header", "saved"],
      ["Weekly journal", "result"],
      ["Documentation", "file"],
    ],
  });

  // The lab header's labels are the ones the worksheet header is drawn from.
  const header = templates.find((t) => t.kind === "lab-worksheet")!.sections[0];
  expect(header.blank === "saved" && header.fields).toEqual([
    "Program",
    "Course",
    "Name of Student",
    "Name of Instructor",
    "Year & Section",
    "Date",
    "A.Y.",
    "Sem",
  ]);

  // docs/formats.md lists the same kinds.
  const table = readFileSync("docs/formats.md", "utf8").split("## Blank parts")[1];
  for (const [kind, parts] of Object.entries(blanks)) {
    const name = templates.find((t) => t.kind === kind)!.name;
    // The table says "Lesson plan" for the "Semi-detailed lesson plan".
    const row = table.split("\n").find((line) => {
      const format = line.split("|")[1]?.trim().toLowerCase();
      return line.startsWith("| ") && name.toLowerCase().endsWith(format);
    });
    expect(row, name).toBeDefined();
    const cells = row!.split("|").slice(2, 5).map((cell) => cell.trim());
    const listed = (blank: string) =>
      parts.filter(([, b]) => b === blank).map(([title]) => title).join(", ") || "none";
    expect(cells, name).toEqual([listed("saved"), listed("file"), listed("result")]);
  }
});

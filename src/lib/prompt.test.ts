import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { templatesFileSchema } from "@/db/starter-data";
import { buildPrompt } from "./prompt";

const starterTemplates = templatesFileSchema.parse(
  JSON.parse(readFileSync("seed/templates.json", "utf8")),
);

const DETAILS = "Make Activity 4 from the photo.\nAnswer all 5 questions.";

describe.each(starterTemplates.map((t) => [t.name, t] as const))(
  "the prompt for %s",
  (_name, template) => {
    const prompt = buildPrompt({ template, spaceName: "Biology", details: DETAILS });

    test("holds the task, the Space and the template's name", () => {
      expect(prompt).toContain(DETAILS);
      expect(prompt).toContain("For: Biology");
      expect(prompt).toContain(template.name);
    });

    test("holds every part with its instructions, in order", () => {
      const places = template.sections.map((section, i) => {
        const heading = prompt.indexOf(`\n${i + 1}. ${section.title}`);
        const instructions = prompt.indexOf(section.instructions, heading);
        expect(heading).toBeGreaterThan(-1);
        expect(instructions).toBeGreaterThan(heading);
        return heading;
      });
      expect(places).toEqual(places.toSorted((a, b) => a - b));
    });

    test("holds every rule", () => {
      for (const rule of template.rules) expect(prompt).toContain(`- ${rule}\n`);
    });

    test("marks only the user's own parts as blank", () => {
      const marked = prompt
        .split("\n")
        .filter((line) => /^\d+\. .*\(LEAVE BLANK/.test(line));
      expect(marked).toHaveLength(
        template.sections.filter((section) => section.leaveBlank).length,
      );
      for (const { title, leaveBlank } of template.sections) {
        expect(marked.some((line) => line.includes(`. ${title} (`))).toBe(leaveBlank);
      }
    });

    test("never lets the AI make up results", () => {
      expect(prompt).toMatch(
        /Never make up readings, observations or results, not even as a simulation/,
      );
    });

    test("asks for the attached files", () => {
      expect(prompt).toContain("I attach my photos or files");
    });
  },
);

test("the lab worksheet leaves the data tables blank", () => {
  const template = starterTemplates.find((t) => t.kind === "lab-worksheet")!;
  expect(buildPrompt({ template, details: DETAILS })).toContain(
    "Leave these parts as marked blanks, even if you could fill them: Data tables, Documentation.",
  );
});

test("works with no Space, no parts, no rules and no blanks", () => {
  const template = { name: "Letter", sections: [], rules: [] };
  const prompt = buildPrompt({ template, details: "  Write it.  " });
  expect(prompt).toContain("## My task\nWrite it.\n\n## Blanks");
  expect(prompt).not.toMatch(/For:|## Format|## Rules|Leave these parts|undefined|false/);
});

"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { templates } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import { readSections, starterFor } from "@/lib/template-sections";
import { MAX_FORMAT_NAME, MAX_PART_INSTRUCTIONS, MAX_RULE, MAX_RULES } from "./limits";

const id = z.uuid();
const changed = { id: templates.id };

const editSchema = z.object({
  id,
  name: z
    .string()
    .trim()
    .min(1, "Type a name for the format.")
    .max(MAX_FORMAT_NAME, "Use a name of 80 characters or fewer."),
  // Each part's new instructions, by its title. Titles, order and blanks stay as saved.
  parts: z
    .array(
      z.object({
        title: z.string().max(200),
        // One line, since the prompt gives each part's instructions on one line.
        instructions: z
          .string()
          .trim()
          .min(1, "Type the instructions for each part.")
          .max(MAX_PART_INSTRUCTIONS, "Use 2000 characters or fewer for each part.")
          .transform((text) => text.replace(/\s*\n\s*/g, " ")),
      }),
    )
    .max(50),
  // One rule a line. Empty lines are left out.
  rules: z
    .array(z.string().trim().max(MAX_RULE, "Use 500 characters or fewer for each rule."))
    .max(MAX_RULES * 5)
    .transform((rules) => rules.filter((rule) => rule.length > 0))
    .pipe(z.array(z.string()).max(MAX_RULES, "Use 20 rules or fewer.")),
});

// Changes a format's name, the instructions of its parts and its rules. The parts
// themselves (titles, order, what is left blank, saved detail labels) never change,
// since the prompt, the checks before saving and the saved details lean on them.
// A part filled with saved details keeps its instructions, since the prompt leaves
// that part out. Parts sent for another shape of format change nothing, and ask
// for a reload.
export async function editFormat(input: {
  id: string;
  name: string;
  parts: { title: string; instructions: string }[];
  rules: string[];
}) {
  return changeAsUser(editSchema, input, async (tx, { id, name, parts, rules }) => {
    const template = await tx.query.templates.findFirst({
      columns: { kind: true, sections: true },
      where: eq(templates.id, id),
    });
    if (!template) return [];
    const sections = readSections(template.kind, template.sections);
    const sameParts =
      parts.length === sections.length &&
      parts.every((part, i) => part.title === sections[i].title);
    if (!sameParts) return [];
    return tx
      .update(templates)
      .set({
        name,
        sections: sections.map((section, i) => ({
          ...section,
          instructions: section.blank === "saved" ? section.instructions : parts[i].instructions,
        })),
        rules,
      })
      .where(eq(templates.id, id))
      .returning(changed);
  });
}

// Puts a format back as its starting format is now, in seed/templates.json.
export async function resetFormat(input: { id: string }) {
  return changeAsUser(z.object({ id }), input, async (tx, { id }) => {
    const template = await tx.query.templates.findFirst({
      columns: { kind: true },
      where: eq(templates.id, id),
    });
    const starter = template && starterFor(template.kind);
    if (!starter) return [];
    return tx
      .update(templates)
      .set({ name: starter.name, sections: starter.sections, rules: starter.rules })
      .where(eq(templates.id, id))
      .returning(changed);
  });
}

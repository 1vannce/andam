"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { templates } from "@/db/schema";
import { type ChangeResult, changeAsUser } from "@/lib/change-as-user";
import { OWN_KIND, readSections, starterFor, type TemplateSection } from "@/lib/template-sections";
import {
  MAX_FORMAT_NAME,
  MAX_PART_INSTRUCTIONS,
  MAX_PART_TITLE,
  MAX_PARTS,
  MAX_RULE,
  MAX_RULES,
} from "./limits";

const id = z.uuid();
const changed = { id: templates.id };

const name = z
  .string()
  .trim()
  .min(1, "Type a name for the format.")
  .max(MAX_FORMAT_NAME, "Use a name of 80 characters or fewer.");

// One line, since the prompt gives each part's instructions on one line.
const instructions = z
  .string()
  .trim()
  .min(1, "Type the instructions for each part.")
  .max(MAX_PART_INSTRUCTIONS, "Use 2000 characters or fewer for each part.")
  .transform((text) => text.replace(/\s*\n\s*/g, " "));

// One rule a line. Empty lines are left out.
const rules = z
  .array(z.string().trim().max(MAX_RULE, "Use 500 characters or fewer for each rule."))
  .max(MAX_RULES * 5)
  .transform((list) => list.filter((rule) => rule.length > 0))
  .pipe(z.array(z.string()).max(MAX_RULES, "Use 20 rules or fewer."));

const editSchema = z.object({
  id,
  name,
  // Each part's new instructions, by its title. Titles, order and blanks stay as saved.
  parts: z
    .array(
      z.object({
        title: z.string().max(200),
        instructions,
      }),
    )
    .max(50),
  rules,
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

// Puts a format back as its starting format is now, in its pack in seed/packs/.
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

// A part of a format she makes herself. A part filled with saved details comes only
// from a copy of another format, with its labels as they were.
const title = z
  .string()
  .trim()
  .min(1, "Type a title for each part.")
  .max(MAX_PART_TITLE, "Use 120 characters or fewer for each title.");
// One shape, not a union, so a missing title gives its own message.
const ownPart = z
  .strictObject({
    title,
    instructions,
    blank: z.enum(["saved", "file", "result"]).optional(),
    fields: z.array(z.string().trim().min(1).max(MAX_FORMAT_NAME)).min(1).max(10).optional(),
  })
  .refine(
    (part) => (part.blank === "saved") === (part.fields !== undefined),
    "This is no longer here. Reload the page.",
  )
  .transform(
    ({ title, instructions, blank, fields }): TemplateSection =>
      blank === "saved"
        ? { title, instructions, blank, fields: fields! }
        : blank
          ? { title, instructions, blank }
          : { title, instructions },
  );

const ownSchema = z.object({
  name,
  sections: z
    .array(ownPart)
    .min(1, "Add at least one part.")
    .max(MAX_PARTS, "Use 30 parts or fewer.")
    // The checks before saving find each part by its title.
    .refine(
      (parts) => new Set(parts.map((part) => part.title.toLowerCase())).size === parts.length,
      "Give each part its own title.",
    ),
  rules,
});

export type OwnFormatInput = z.input<typeof ownSchema>;

// Adds a format she made, from a blank page or a copy. `id` is the new format's.
export async function addOwnFormat(input: OwnFormatInput): Promise<ChangeResult & { id?: string }> {
  let added: string | undefined;
  const result = await changeAsUser(ownSchema, input, async (tx, format, ownerId) => {
    const rows = await tx
      .insert(templates)
      .values({ ownerId, kind: OWN_KIND, ...format })
      .returning(changed);
    added = rows[0]?.id;
    return rows;
  });
  return result.error ? result : { id: added };
}

// Changes all of a format she made: its name, parts and rules. Starting formats keep
// their parts and go through editFormat.
export async function changeOwnFormat(input: OwnFormatInput & { id: string }) {
  return changeAsUser(ownSchema.extend({ id }), input, (tx, { id, ...format }) =>
    tx
      .update(templates)
      .set(format)
      .where(and(eq(templates.id, id), eq(templates.kind, OWN_KIND)))
      .returning(changed),
  );
}

// Deletes a format she made. Work saved with it stays, since saved work keeps its text
// and its parts. Then Formats opens, since the page of the format is gone.
export async function deleteOwnFormat(input: { id: string }) {
  const result = await changeAsUser(z.object({ id }), input, (tx, { id }) =>
    tx
      .delete(templates)
      .where(and(eq(templates.id, id), eq(templates.kind, OWN_KIND)))
      .returning(changed),
  );
  if (result.error) return result;
  redirect("/formats");
}

import { z } from "zod";
import { BLANK_KINDS, type TemplateSection } from "@/lib/template-sections";
import {
  MAX_FORMAT_NAME,
  MAX_PART_INSTRUCTIONS,
  MAX_PART_TITLE,
  MAX_PARTS,
  MAX_RULE,
  MAX_RULES,
} from "./limits";

// What a format may hold, whoever wrote it: the user, a classmate who shared it, or the AI
// that read a sample.

export const formatName = z
  .string()
  .trim()
  .min(1, "Type a name for the format.")
  .max(MAX_FORMAT_NAME, "Use a name of 80 characters or fewer.");

// One line, since the prompt gives each part's instructions on one line.
export const partInstructions = z
  .string()
  .trim()
  .min(1, "Say what goes in each part.")
  .max(MAX_PART_INSTRUCTIONS, "Use 2000 characters or fewer for each part.")
  .transform((text) => text.replace(/\s*\n\s*/g, " "));

// One rule a line. Empty lines are left out.
export const formatRules = z
  .array(z.string().trim().max(MAX_RULE, "Use 500 characters or fewer for each reminder."))
  .max(MAX_RULES * 5)
  .transform((list) => list.filter((rule) => rule.length > 0))
  .pipe(z.array(z.string()).max(MAX_RULES, "Use 20 reminders or fewer."));

// A part of a format she makes herself. A part filled with saved details comes from a copy
// of another format, with its labels as they were, or from the switch for her name and
// class details (HEADER in ./new/format-draft.ts).
const title = z
  .string()
  .trim()
  .min(1, "Type a heading for each part.")
  .max(MAX_PART_TITLE, "Use 120 characters or fewer for each heading.");
// One shape, not a union, so a missing title gives its own message.
const ownPart = z
  .strictObject({
    title,
    instructions: partInstructions,
    blank: z.enum(BLANK_KINDS).optional(),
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

export const ownFormatSchema = z.object({
  name: formatName,
  sections: z
    .array(ownPart)
    .min(1, "Add at least one part.")
    .max(MAX_PARTS, "Use 30 parts or fewer.")
    // The checks before saving find each part by its title.
    .refine(
      (parts) => new Set(parts.map((part) => part.title.toLowerCase())).size === parts.length,
      "Give each part its own heading.",
    ),
  rules: formatRules,
});

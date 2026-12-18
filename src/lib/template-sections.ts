import { z } from "zod";
import starterFile from "../../seed/templates.json";

// The kinds of parts the AI leaves for the user. See docs/formats.md, "Blank parts".
// - saved: details that stay the same, such as a name or a letterhead. Filled by the app.
// - file: the user's own photos or scans, placed as they are.
// - result: the user's own data. The AI copies it exactly from what the user attaches.
export const BLANK_KINDS = ["saved", "file", "result"] as const;
export type BlankKind = (typeof BLANK_KINDS)[number];

const text = z.string().min(1);

export const sectionSchema = z.union([
  z.strictObject({
    title: text,
    instructions: text,
    blank: z.literal("saved"),
    // The labels of the saved details this part holds, such as "Program".
    fields: z.array(text).min(1),
  }),
  z.strictObject({
    title: text,
    instructions: text,
    blank: z.enum(["file", "result"]).optional(),
  }),
]);

// One part of a template. A part with no `blank` is written by the AI.
export type TemplateSection = z.infer<typeof sectionSchema>;

// Before blank kinds, a part only had `leaveBlank`. Rows made then are still in the
// database, and so is starter data nobody has claimed yet.
const oldSectionSchema = z.strictObject({
  title: text,
  instructions: text,
  leaveBlank: z.boolean(),
});
type OldSection = z.infer<typeof oldSectionSchema>;

export const storedSectionSchema = z.union([sectionSchema, oldSectionSchema]);
export type StoredSection = z.infer<typeof storedSectionSchema>;

const starterTemplates = z
  .array(z.looseObject({ kind: text, sections: z.array(sectionSchema) }))
  .parse(starterFile);

// Users cannot edit templates, so an old part of a starter kind is an older copy of
// the starter part with the same title, and reads as that part. Any other old part
// the user had to fill becomes "result": the AI writes nothing there but the user's
// own data, copied exactly.
function upgrade(kind: string, section: OldSection): TemplateSection {
  const starter = starterTemplates
    .find((template) => template.kind === kind)
    ?.sections.find(({ title }) => title === section.title);
  if (starter) return starter;
  const { title, instructions, leaveBlank } = section;
  return leaveBlank ? { title, instructions, blank: "result" } : { title, instructions };
}

export function readSections(kind: string, stored: StoredSection[]): TemplateSection[] {
  return stored.map((section) =>
    "leaveBlank" in section ? upgrade(kind, section) : section,
  );
}

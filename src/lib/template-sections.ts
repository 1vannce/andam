import { z } from "zod";
import accountancyPack from "../../seed/packs/accountancy.json";
import businessPack from "../../seed/packs/business.json";
import corePack from "../../seed/packs/core.json";
import educationPack from "../../seed/packs/education.json";
import engineeringPack from "../../seed/packs/engineering.json";
import itPack from "../../seed/packs/it.json";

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

// What an exam ahead covers. Saved work will be tagged with the IDs, so one never changes
// once it is in use, and no two are the same in any pack. See docs/sources.md.
const topic = { id: text, name: text };
const examSchema = z.strictObject({
  id: text,
  exam: text,
  topics: z
    .array(z.strictObject({ ...topic, subtopics: z.array(z.strictObject(topic)).min(1).optional() }))
    .min(1),
});

// A course pack, one file in seed/packs/: the starting formats of a course, and the
// words in a subject's name that suggest some of them. A new course is a new file here.
const packSchema = z.strictObject({
  id: text,
  name: text,
  subjectHints: z.array(
    // Words in lower case. The formats are kinds, from this pack.
    z.strictObject({ words: z.array(text).min(1), formats: z.array(text).min(1) }),
  ),
  // The exams of the course, such as one board for each kind of engineer. Left out when
  // it has none. Shown on the Exam review page, src/app/(app)/shelf/.
  review: z.array(examSchema).min(1).optional(),
  formats: z.array(
    z.strictObject({
      name: text,
      kind: text,
      // Short texts for the user, never for the AI: what it is for, what to have ready
      // before starting, and a task to go by.
      guide: z.strictObject({ about: text, ready: text, example: text }),
      // Made from public sources, with no real student's sheet yet. Its pages say so.
      starter: z.literal(true).optional(),
      // For the job after school. Nobody gets it until they add it (src/lib/shelf.ts).
      work: z.literal(true).optional(),
      sections: z.array(sectionSchema),
      rules: z.array(text),
    }),
  ),
});

// "core" fits any course. The rest are for one course each.
export const PACKS = z.array(packSchema).parse([
  corePack,
  educationPack,
  itPack,
  engineeringPack,
  accountancyPack,
  businessPack,
]);

// The formats as an account keeps them. Whether one is a starter, and its guide, stay in
// its pack.
const formatsIn = (packs: typeof PACKS) =>
  packs.flatMap(({ formats }) =>
    formats.map(({ name, kind, sections, rules }) => ({ name, kind, sections, rules })),
  );

// The formats of the core pack and the named ones, less the ones for work after school.
export function formatsOfPacks(ids: string[]) {
  return formatsIn(
    PACKS.filter(({ id }) => id === "core" || ids.includes(id)).map((pack) => ({
      ...pack,
      formats: pack.formats.filter(({ work }) => !work),
    })),
  );
}

// The formats for work after school of one pack.
export const workFormatsOf = (id: string | null | undefined) =>
  formatsIn(
    PACKS.filter((pack) => pack.id === id).map((pack) => ({
      ...pack,
      formats: pack.formats.filter(({ work }) => work),
    })),
  );

// What a user can pick as their course: every pack but the core one, which fits all.
export const COURSES = PACKS.filter(({ id }) => id !== "core").map(({ id, name }) => ({
  id,
  name,
}));

// Every starting format, from all packs.
export const STARTING_FORMATS = formatsIn(PACKS);

const STARTER_KINDS = new Set(
  PACKS.flatMap(({ formats }) => formats.filter(({ starter }) => starter).map(({ kind }) => kind)),
);

// Whether a format still needs a check against an instructor's own. It goes by the kind,
// so a user's edits do not change it.
export const isStarter = (kind: string) => STARTER_KINDS.has(kind);

const GUIDES = new Map(PACKS.flatMap(({ formats }) => formats.map(({ kind, guide }) => [kind, guide])));

// The guide of a starting format, found by kind as `isStarter` does, so accounts keep no copy.
// A format of the user's own has none.
export const guideOf = (kind: string) => GUIDES.get(kind);

// The kind of every format a user makes herself. It has no starting format, so it is
// never reset, never seeded and never part of a module.
export const OWN_KIND = "own";

export type StarterTemplate = { name: string; sections: TemplateSection[]; rules: string[] };

// The starting format of a kind, as its pack has it now. Reset goes back to it.
export function starterFor(kind: string): StarterTemplate | undefined {
  const starter = STARTING_FORMATS.find((template) => template.kind === kind);
  return starter && { name: starter.name, sections: starter.sections, rules: starter.rules };
}

// Whether a format differs from its starting format. A format with no starting
// format of its kind has nothing to go back to, so it never reads as edited.
export function isEdited(template: {
  kind: string;
  name: string;
  sections: StoredSection[];
  rules: string[];
}): boolean {
  const starter = starterFor(template.kind);
  if (!starter) return false;
  const sections = readSections(template.kind, template.sections);
  return (
    template.name !== starter.name ||
    JSON.stringify(template.rules) !== JSON.stringify(starter.rules) ||
    sections.length !== starter.sections.length ||
    sections.some((section, i) => !sameSection(section, starter.sections[i]))
  );
}

const sameSection = (a: TemplateSection, b: TemplateSection) =>
  a.title === b.title &&
  a.instructions === b.instructions &&
  a.blank === b.blank &&
  JSON.stringify("fields" in a ? a.fields : null) ===
    JSON.stringify("fields" in b ? b.fields : null);

// Whether a part of a format of this kind is one of the app's own. Any part of a starting
// format is, since its parts stay when it is edited. A part of an own format is when it was
// copied from one: it still holds those instructions, or its starting part names no heading, as
// in a letter, and most parts of that format are here too.
export const isStartingPart =
  (kind: string | undefined) =>
  (part: TemplateSection, all: TemplateSection[] = [part]) =>
    STARTING_FORMATS.some(({ kind: starting, sections }) => {
      const same = sections.find(
        ({ title, blank }) => title === part.title && blank === part.blank,
      );
      // An edit can take out the words that ask for a heading. Its title is the heading then.
      const names = /\bthe heading ["“]/i;
      if (starting === kind) {
        return !same || names.test(part.instructions) || !names.test(same.instructions);
      }
      if (!same) return false;
      if (part.instructions.includes(same.instructions)) return true;
      const copied = sections.filter(({ title }) => all.some((one) => one.title === title));
      return !names.test(same.instructions) && copied.length * 2 > sections.length;
    });

// Saving an edit stores every part in today's shape, so an old part is only in a
// row the user never edited. An old part of a starter kind is then an older copy of
// the starter part with the same title, and reads as that part. Any other old part
// the user had to fill becomes "result": the AI writes nothing there but the user's
// own data, copied exactly.
function upgrade(kind: string, section: OldSection): TemplateSection {
  const starter = STARTING_FORMATS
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

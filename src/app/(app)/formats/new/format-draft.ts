import type { TemplateSection } from "@/lib/template-sections";
import type { PlainKey } from "@/lib/text";
import { MAX_PARTS, MAX_RULE, MAX_RULES } from "../limits";

// A format while it is made or changed, as its form holds it. No zod and no course packs
// here: the form runs in the browser. What may be saved is checked on the server, by
// ../own-format.ts.

// Who fills a part: the AI, or the user with her own results or photos. A part filled with
// saved details is shown, not typed.
export type FilledBy = "ai" | "result" | "file";
type SavedPart = { key: number; title: string; instructions: string; blank: "saved"; fields: string[] };
export type Part =
  | { key: number; title: string; instructions: string; blank: FilledBy }
  | SavedPart;
// `rules` is the text of the box, one a line. `header` is her details that the switch took
// out, to put back as they were.
export type FormatDraft = { name: string; parts: Part[]; rules: string; header?: SavedPart };

type Format = { name: string; sections: TemplateSection[]; rules: string[] };

export const toDraft = ({ name, sections, rules }: Format): FormatDraft => ({
  name,
  parts: sections.map((section, key) =>
    section.blank === "saved"
      ? { key, ...section }
      : {
          key,
          title: section.title,
          instructions: section.instructions,
          blank: section.blank ?? "ai",
        },
  ),
  rules: rules.join("\n"),
});

export const toSections = (parts: Part[]): TemplateSection[] =>
  parts.map((part) =>
    part.blank === "saved"
      ? { title: part.title, instructions: part.instructions, blank: "saved", fields: part.fields }
      : part.blank === "ai"
        ? { title: part.title, instructions: part.instructions }
        : { title: part.title, instructions: part.instructions, blank: part.blank },
  );

export const linesOf = (rules: string) =>
  rules
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// Puts a line in the box of reminders, or takes it out.
export const toggleLine = (rules: string, line: string) =>
  linesOf(rules).includes(line)
    ? rules
        .split("\n")
        .filter((one) => one.trim() !== line)
        .join("\n")
    : [...(rules.trim() ? [rules.trimEnd()] : []), line].join("\n");

const newKey = (parts: Part[]) => Math.max(-1, ...parts.map(({ key }) => key)) + 1;
const emptyPart = (key: number): Part => ({ key, title: "", instructions: "", blank: "ai" });
const heading = (part: { title: string }) => part.title.trim().toLowerCase();

export const hasHeading = (parts: Part[], title: string) =>
  parts.some((part) => heading(part) === heading({ title }));

export const addEmpty = (parts: Part[]): Part[] => [...parts, emptyPart(newKey(parts))];

// Adds a whole part for the AI to write. It takes the place of a last part that is still
// empty, such as the only one of a new format. `key` is the part's.
export function addReady(parts: Part[], ready: { title: string; instructions: string }) {
  const last = parts.at(-1);
  const isEmpty = last?.blank === "ai" && !last.title.trim() && !last.instructions.trim();
  const key = isEmpty ? last.key : newKey(parts);
  const kept = isEmpty ? parts.slice(0, -1) : parts;
  return { parts: [...kept, { key, ...ready, blank: "ai" as const }], key };
}

// The part whose heading another part has too, or nothing. The one she can type in.
export function repeated(parts: Part[]): number | undefined {
  const seen = new Map<string, Part>();
  for (const part of parts) {
    if (!part.title.trim()) continue;
    const first = seen.get(heading(part));
    if (first) return (part.blank === "saved" ? first : part).key;
    seen.set(heading(part), part);
  }
}

// What the server would refuse in a format (../own-format.ts), and the box to fix it in. The
// boxes themselves stop at their longest text, and ask for one, but take only spaces.
export type Problem = { message: PlainKey } & (
  | { box: "name" | "rules" }
  | { box: "title" | "what"; key: number }
);
export function problemOf({ name, parts, rules }: FormatDraft): Problem | undefined {
  if (!name.trim()) return { box: "name", message: "msg.formatName" };
  for (const { key, title, instructions } of parts) {
    if (!title.trim()) return { box: "title", key, message: "msg.partTitle" };
    if (!instructions.trim()) return { box: "what", key, message: "msg.partInstructions" };
  }
  const twice = repeated(parts);
  if (twice !== undefined) return { box: "title", key: twice, message: "msg.partTitlesSame" };
  const reminders = linesOf(rules);
  if (reminders.some((line) => line.length > MAX_RULE)) return { box: "rules", message: "msg.ruleLength" };
  if (reminders.length > MAX_RULES) return { box: "rules", message: "msg.tooManyRules" };
}

// Her name and class details, as most starting formats have them. The labels are the ones
// of Settings and of a subject's page, and the paper prints them, so they stay in English.
const HEADER: Omit<SavedPart, "key"> = {
  title: "Header",
  instructions:
    "Above the title, two columns, no visible borders: Name of Student, Course, Year & Section, Date. The app draws it from the user's saved details.",
  blank: "saved",
  fields: ["Name of Student", "Course", "Year & Section", "Date"],
};

// A letterhead and a footer are saved details too, but not about her.
const OF_THE_SCHOOL = ["letterhead", "footer"];
const isHeader = (part: Part): part is SavedPart =>
  part.blank === "saved" &&
  part.fields.some((label) => !OF_THE_SCHOOL.includes(label.trim().toLowerCase()));

// Her details at the top, if the format has them. Saved details go on top of the paper only
// when they are listed before every other part (drawSavedParts in src/lib/saved-details.ts).
export function headerOf(parts: Part[]): SavedPart | undefined {
  const written = parts.findIndex(({ blank }) => blank !== "saved");
  return (written < 0 ? parts : parts.slice(0, written)).filter(isHeader)[0];
}

export function takeHeader(parts: Part[]): Part[] {
  const header = headerOf(parts);
  const rest = parts.filter((part) => part !== header);
  return rest.length > 0 ? rest : [emptyPart(newKey(parts))];
}

const lowerHeader = (parts: Part[], header: { title: string }) =>
  parts.find((part) => part.blank === "saved" && heading(part) === heading(header));

// A full format has no room for her details, unless they are there already, lower down.
export const canPutHeader = (parts: Part[], before?: SavedPart) =>
  parts.length < MAX_PARTS || lowerHeader(parts, before ?? HEADER) !== undefined;

// Puts her details on top, under a letterhead. `before` is the part that was taken out, so a
// copy gets its own labels back. One she moved down goes up again.
export function putHeader(parts: Part[], before?: SavedPart): Part[] {
  const header = before ?? HEADER;
  const lower = lowerHeader(parts, header);
  const rest = parts.filter((part) => part !== lower);
  const written = rest.findIndex(({ blank }) => blank !== "saved");
  const at = written < 0 ? rest.length : written;
  return [...rest.slice(0, at), lower ?? { ...header, key: newKey(parts) }, ...rest.slice(at)];
}

// `nameOf` gives the name shown for a stored label.
export const headerLabels = (header: SavedPart | undefined, nameOf: (label: string) => string) =>
  (header ?? HEADER).fields.map(nameOf).join(", ");

const isText = (value: unknown): value is string => typeof value === "string";
const isPart = (value: unknown): value is Part => {
  if (typeof value !== "object" || value === null) return false;
  const { key, title, instructions, blank, fields } = value as Record<string, unknown>;
  if (!Number.isInteger(key) || !isText(title) || !isText(instructions)) return false;
  return blank === "saved"
    ? Array.isArray(fields) && fields.length > 0 && fields.every(isText)
    : blank === "ai" || blank === "result" || blank === "file";
};

// The draft kept on this device, or nothing when there is none that can be read. One with no
// header that can be read is still what she typed.
export function readDraft(kept: string | null | undefined): FormatDraft | undefined {
  let draft: Record<string, unknown> | null;
  try {
    draft = JSON.parse(kept ?? "null");
  } catch {
    return undefined;
  }
  const { name, parts, rules, header } = draft ?? {};
  if (!isText(name) || !isText(rules)) return undefined;
  if (!Array.isArray(parts) || parts.length === 0 || !parts.every(isPart)) return undefined;
  return {
    name,
    parts,
    rules,
    ...(isPart(header) && header.blank === "saved" ? { header } : {}),
  };
}

import { z } from "zod";
import { formatDay } from "./day";
import { joinPairs } from "./detail-help";
import type { Block, Run } from "./document";
import type { TemplateSection } from "./template-sections";

// Saved details are what stays the same from one work to the next, such as a name, a
// course or a letterhead: label to value. The labels come from the "saved" parts of the
// user's templates (`fields`). The profile holds them for every Space, and a Space can
// hold its own. The AI never writes them: the app draws them around the saved text, on
// the page and in Word and PDF. See docs/formats.md, "Blank parts".

export type Details = Record<string, string>;

// Filled with the day the work was saved, never typed.
export const DATE_LABEL = "Date";
// Drawn as they are, without the label: a letterhead at the top, a footer at the end.
const LETTERHEAD = "letterhead";
const FOOTER = "footer";

export const MAX_LABEL_LENGTH = 80;
export const MAX_DETAIL_LENGTH = 2000;
const MAX_LABELS = 60;

const isLabel = (label: string, name: string) => label.trim().toLowerCase() === name;

// What is in the database. Anything else in the column is left out.
export const readDetails = (value: unknown): Details =>
  z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((record) =>
      Object.fromEntries(
        Object.entries(record).filter(
          (entry): entry is [string, string] =>
            typeof entry[1] === "string" && entry[1].trim() !== "",
        ),
      ),
    )
    .parse(value);

// A change from a form: label to the new value. An empty value takes the detail out.
export const detailsChangeSchema = z
  .record(
    z.string().trim().min(1).max(MAX_LABEL_LENGTH),
    z
      .string()
      .max(MAX_DETAIL_LENGTH, `Use ${MAX_DETAIL_LENGTH} characters or fewer for each detail.`)
      .transform((value) => value.trim() || null),
  )
  .refine((change) => Object.keys(change).length <= MAX_LABELS, "Too many details.");

// The labels to ask for, in the order the templates list them, each once.
export function savedLabels(templates: TemplateSection[][]): string[] {
  const labels = templates.flatMap((sections) =>
    sections.flatMap((section) => (section.blank === "saved" ? section.fields : [])),
  );
  return [...new Set(labels)].filter((label) => label !== DATE_LABEL);
}

// The names of the formats that use each label, each name once.
export function formatsByLabel(
  templates: { name: string; sections: TemplateSection[] }[],
): Record<string, string[]> {
  return Object.fromEntries(
    savedLabels(templates.map(({ sections }) => sections)).map((label) => {
      const users = templates.filter(({ sections }) => savedLabels([sections]).includes(label));
      return [label, [...new Set(users.map(({ name }) => name))]];
    }),
  );
}

// The details to use: the profile's, then the Space's, then those kept in a saved work.
// A later one takes the place of an earlier one. Labels that ask for the same thing are
// joined inside each first, so a Space's Teacher wins over the profile's Name of Instructor.
export const mergeDetails = (...layers: Details[]): Details =>
  Object.assign({}, ...layers.map(joinPairs));

// The saved labels of a template that have no value yet.
export const missingDetails = (sections: TemplateSection[], details: Details) =>
  savedLabels([sections]).filter((label) => !details[label]?.trim());

// "2026-12-18", the day the work was saved on the user's device.
export const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  // A day that does not exist, such as February 31, would move to another one.
  .refine((day) => {
    const time = Date.parse(day);
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === day;
  });

// What the app draws before and after the saved text.
export type SavedParts = { top: Block[]; bottom: Block[] };
export const NO_SAVED_PARTS: SavedParts = { top: [], bottom: [] };

// More labels than this are laid out in two columns, like a worksheet header.
const COLUMNS_FROM = 4;

const blank = (label: string): Run => ({ text: `[BLANK: ${label}]`, blank: true });

// The saved parts of a template, filled with the user's details. A part listed before
// every part in the text goes at the top, any other at the end. A missing detail is a
// marked blank, like any other blank the user still has to fill.
export function drawSavedParts(
  sections: TemplateSection[],
  details: Details,
  savedOn: string,
): SavedParts {
  const value = (label: string): Run[] => {
    const text = label === DATE_LABEL ? formatDay(savedOn) : details[label]?.trim();
    return text ? [{ text }] : [blank(label)];
  };
  const labelled = (label: string): Run[] => [{ text: `${label}: ` }, ...value(label)];

  const top: Block[] = [];
  const bottom: Block[] = [];
  const footers: Block[] = [];
  let written = false;
  for (const section of sections) {
    if (section.blank !== "saved") {
      written = true;
      continue;
    }
    const place = written ? bottom : top;
    const labels = section.fields.filter(
      (label) => !isLabel(label, LETTERHEAD) && !isLabel(label, FOOTER),
    );
    for (const label of section.fields) {
      if (isLabel(label, LETTERHEAD)) place.push({ type: "paragraph", runs: value(label) });
      if (isLabel(label, FOOTER)) footers.push({ type: "paragraph", runs: value(label) });
    }
    if (labels.length === 0) continue;
    if (labels.length >= COLUMNS_FROM) {
      // Label and value, two to a row, in the order the template lists them.
      const rows: Run[][][] = [];
      for (let i = 0; i < labels.length; i += 2) {
        rows.push([labelled(labels[i]), labels[i + 1] ? labelled(labels[i + 1]) : []]);
      }
      place.push({ type: "table", header: null, rows, align: ["left", "left"], borders: false });
    } else {
      const lines = labels.flatMap((label) => [{ text: "\n" }, ...labelled(label)]);
      place.push({
        type: "paragraph",
        runs: [{ text: `${section.title}:`, bold: true }, ...lines],
      });
    }
  }
  return { top, bottom: [...bottom, ...footers] };
}

export const withSavedParts = (blocks: Block[], { top, bottom }: SavedParts): Block[] => [
  ...top,
  ...blocks,
  ...bottom,
];

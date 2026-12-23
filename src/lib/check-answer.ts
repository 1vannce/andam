import { plainText, readDocument, type Block, type Run } from "./document";
import type { TemplateSection } from "./template-sections";

// Compares an answer with its format, in plain code with no AI: headings that are not
// there, parts in another order, and [BLANK: ...] marks still to fill. It only reads. It
// goes by headings, so it can miss things, and the page must say so.

// The heading an answer needs for one part. `optional`: the format does not always ask for
// it, so only its place is checked.
export type NeededHeading = { heading: string; optional?: true };

export type AnswerCheck = {
  missing: string[];
  // In the order they are in the answer, when that is not the order of the format.
  order: string[];
  // What each blank asks for. "" when it does not say.
  blanks: string[];
};

// The sentence that names a part's own heading, as every pack writes it. A part can speak of
// another part's heading too, as in "Answer each item under the heading ...".
const NAMED_HEADING = /(?:^|[.!?]\s+)Use the heading ["“]([^"“”]+)["”]/i;

// `isKnown` says that a part came with the app as it is. Those say which heading to use, or
// have none, as in a letter. For a part the user wrote, its title is the heading.
export function neededHeadings(
  sections: TemplateSection[],
  isKnown: (section: TemplateSection) => boolean,
): NeededHeading[] {
  return sections.flatMap((section): NeededHeading[] => {
    // The app draws these itself.
    if (section.blank === "saved") return [];
    const { title, instructions } = section;
    if (/\bno heading\b/i.test(instructions)) return [];
    const named = NAMED_HEADING.exec(instructions)?.[1];
    const heading = named ?? title;
    if (/\b(?:write|include|add) (?:it|them|this) (?:only )?if\b|\bskip this\b/i.test(instructions)) {
      return [{ heading, optional: true }];
    }
    return [named || section.blank || !isKnown(section) ? { heading } : { heading, optional: true }];
  });
}

// How much of what a blank asks for is shown.
const MAX_BLANK = 80;

// `hasPhotos`: the headings of the parts that have a photo. The app adds their heading, and
// their photo is no longer a blank.
export function checkAnswer(
  text: string,
  needed: NeededHeading[],
  hasPhotos: string[] = [],
): AnswerCheck {
  const blocks = readDocument(text);
  const lines = blocks.flatMap((block, at) =>
    headingLines(block).map((reads) => ({ block: at, reads })),
  );
  const names = needed.map(({ heading }) => readName(heading));
  const isSame = (a: Name, b: Name) =>
    a.rest === b.rest && (a.rest !== "" || (a.number === b.number && a.word === b.word));
  // The part each line is the exact name of, if any. It is not the start of another one then.
  const exact = (reads: Reading[]) => names.filter((name) => reads.some((r) => matches(r, name)));
  const placesOf = (name: Name) => {
    const shared = names.filter((one) => isSame(one, name)).length > 1;
    return lines.flatMap(({ reads }, at) => {
      const own = exact(reads);
      const hit = own.length > 0 ? own.some((one) => isSame(one, name)) : reads.some((r) => matches(r, name, true));
      return hit && (!shared || reads.some((r) => r.names.some(({ number }) => number === name.number)))
        ? [at]
        : [];
    });
  };
  const places = names.map(placesOf);
  // "A. Activity" and "B. Activity", both written as "Activity", or as "1. Activity" and
  // "2. Activity": the lines that no part has yet go to the parts with none, one each.
  names.forEach((name, i) => {
    if (places[i].length > 0) return;
    const free = lines.findIndex(
      ({ reads }, at) =>
        names.filter((one) => isSame(one, name)).length > 1 &&
        !places.some((taken) => taken.includes(at)) &&
        reads.some((r) => matches(r, name, exact(reads).length === 0)),
    );
    if (free >= 0) places[i] = [free];
  });

  const found = needed.map(({ heading, optional }, i) => ({ heading, optional, at: places[i] }));
  const present = found.filter(({ at }) => at.length > 0);
  // The blocks under the heading of a part that has a photo, up to the next part.
  const withPhoto = (block: number) => {
    const last = present
      .flatMap(({ heading, at }) => at.map((one) => ({ heading, block: lines[one].block })))
      .filter((one) => one.block <= block)
      .sort((a, b) => b.block - a.block)[0];
    return last !== undefined && hasPhotos.includes(last.heading);
  };
  return {
    missing: found
      .filter(({ heading, at, optional }) => at.length === 0 && !optional && !hasPhotos.includes(heading))
      .map(({ heading }) => heading),
    order: isInOrder(present.map(({ at }) => at))
      ? []
      : [...present].sort((a, b) => a.at[0] - b.at[0]).map(({ heading }) => heading),
    blanks: blocks.flatMap((block, at) =>
      blanksOf(block).filter((name) => !(/\bphoto/i.test(name) && withPhoto(at))),
    ),
  };
}

// Whether every part has a place after the one before it. An answer with several problems
// names each part more than once, and may leave out a step in the first.
function isInOrder(places: number[][]) {
  let last = -1;
  return places.every((at) => {
    const next = at.find((place) => place > last);
    if (next === undefined) return false;
    last = next;
    return true;
  });
}

// One way to read a line. `open`: it can say more than the name, as in "Key ideas (Lesson 1)"
// or "Problem: late orders". `names`: "1. I. Objectives" has two numbers, so two names.
type Reading = { names: Name[]; open: boolean };

// The lines that can name a part, each with the ways to read it: a heading, a line of its
// own, a start in bold, or the start of an item in a numbered list. A code block names none.
function headingLines(block: Block): Reading[][] {
  const read = (text: string, open: boolean) => ({ names: readNames(text), open });
  switch (block.type) {
    case "heading":
      return [[read(plainText(block.runs), true)]];
    case "paragraph":
      return linesOf(block.runs).map((runs) => {
        // An emoji can stand before the bold.
        const from = Math.max(runs.findIndex(({ text }) => /[\p{L}\p{N}]/u.test(text)), 0);
        const rest = runs.slice(from);
        const end = rest.findIndex(({ bold }) => !bold);
        const bold = end < 0 ? rest : rest.slice(0, end);
        return [
          ...(bold.length > 0 ? [read(plainText(bold), true)] : []),
          read(plainText(runs), false),
        ];
      });
    case "list":
      return block.items.flatMap(({ label, ticked, blocks: [first] }) =>
        ticked === undefined && /[\p{L}\p{N}]/u.test(label) && first
          ? headingLines(first).map((reads, i) =>
              reads.map(({ names, open }) => ({
                names: names.map((name) => ({
                  ...name,
                  number: name.number ?? (i === 0 ? readName(`${label} x`).number : undefined),
                })),
                open,
              })),
            )
          : [],
      );
    default:
      return [];
  }
}

// The runs of a paragraph, line by line.
function linesOf(runs: Run[]): Run[][] {
  const lines: Run[][] = [[]];
  for (const run of runs) {
    run.text.split("\n").forEach((text, i) => {
      if (i > 0) lines.push([]);
      if (text) lines[lines.length - 1].push({ ...run, text });
    });
  }
  return lines;
}

// What each blank under a block asks for. Read over all runs, since bold text or a formula
// inside a blank splits it. A code block has none.
function blanksOf(block: Block): string[] {
  const read = (runs: Run[]) => {
    const text = runs
      .map(({ text, math }) => (math ? text.replace(/[[\]]/g, " ") : text))
      .join("");
    return [...text.matchAll(/\[BLANK\b\s*:?([^\]]*)\]/gi)].map(([, name]) =>
      name.trim().slice(0, MAX_BLANK),
    );
  };
  switch (block.type) {
    case "heading":
    case "paragraph":
      return read(block.runs);
    case "list":
      return block.items.flatMap(({ blocks }) => blocks.flatMap(blanksOf));
    case "quote":
      return block.blocks.flatMap(blanksOf);
    case "table":
      return [...(block.header ?? []), ...block.rows.flat()].flatMap(read);
    default:
      return [];
  }
}

// "## 8. Data tables:", "VIII – Data Tables" and "**Data tables** ✅" all read "data tables",
// with the number "8" or "viii". "Part I" is only a number, with its `word`.
type Name = { word?: string; number?: string; rest: string };

const ROMAN = "(?=[ivx])x{0,3}(?:ix|iv|v?i{0,3})";
const NUMBERED = new RegExp(
  `^(?:(part|section|step)\\s+(\\d+|${ROMAN}|[a-z])(?![\\p{L}\\p{N}])|(\\d+|${ROMAN}|[a-z])(?:\\s*[.):]|\\s+[–—-])|(\\d+|(?=..)${ROMAN})(?=\\s))\\s*[.):–—-]?\\s*(.*)$`,
  "u",
);

// No heading is longer. A long row of dots would take seconds to trim.
const MAX_NAME = 300;

function readName(text: string): Name {
  const tidy = text
    .slice(0, MAX_NAME)
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s*&\s*/g, " and ")
    .replace(/\s+/g, " ")
    // Emoji and marks around it.
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})]+$/gu, "");
  const [, word, part, marked, spaced, rest] = NUMBERED.exec(tidy) ?? [];
  const number = part ?? marked ?? spaced;
  return number === undefined ? { rest: tidy } : { word, number, rest };
}

function readNames(text: string): Name[] {
  const name = readName(text);
  const inner = readName(name.rest);
  return inner.number === undefined ? [name] : [name, inner];
}

// Whether a line names the part. With `start`, it may only begin with the name.
const matches = ({ names, open }: Reading, wanted: Name, start = false) =>
  names.some(({ word, number, rest }) => {
    // "Part I: Reading" for the part "Part I", but not item 1 of a list.
    if (wanted.rest === "") return number === wanted.number && word === wanted.word;
    return (
      rest === wanted.rest ||
      (start &&
        open &&
        rest.startsWith(wanted.rest) &&
        /^\s*[(:,–—-]/.test(rest.slice(wanted.rest.length)))
    );
  });

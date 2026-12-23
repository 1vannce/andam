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
  // The format names no heading that must be there.
  noNeeded?: true;
};

// The sentence that names a part's own heading, as every pack writes it. A part can speak of
// another part's heading too, as in "Answer each item under the heading ...".
const NAMED_HEADING = /(?:^|[.!?]\s+)Use the heading ["“]([^"“”]+)["”]/i;

const MAY_SKIP = /\b(?:write|include|add) (?:it|them|this) (?:only )?if\b|\bskip this\b/i;
const MAY_SKIP_THIS =
  /(?<!not |n['’]t )\b(?:write|include|add|skip|leave) this (?:part |section )?(?:out |only )?(?:if|when)\b|^optional\b/i;

// `isKnown` says that a part came with the app as it is. Those say which heading to use, or
// have none, as in a letter. For a part the user wrote, its title is the heading.
export function neededHeadings(
  sections: TemplateSection[],
  isKnown: (section: TemplateSection, sections: TemplateSection[]) => boolean,
): NeededHeading[] {
  return sections.flatMap((section): NeededHeading[] => {
    // The app draws these itself.
    if (section.blank === "saved") return [];
    const { title, instructions } = section;
    const known = isKnown(section, sections);
    if (/\bno heading\b(?! (?:numbers?|levels?|styles?|colou?rs?)\b)/i.test(instructions)) return [];
    const named = NAMED_HEADING.exec(instructions)?.[1];
    const heading = named ?? title;
    if ((known ? MAY_SKIP : MAY_SKIP_THIS).test(instructions)) {
      return [{ heading, optional: true }];
    }
    return [named || section.blank || !known ? { heading } : { heading, optional: true }];
  });
}

// How much of what a blank asks for is shown.
const MAX_BLANK = 80;

// `hasPhotos`: the heading of the part of each photo. The app adds that heading, and each photo
// fills one blank under it.
export function checkAnswer(
  text: string,
  needed: NeededHeading[],
  hasPhotos: string[] = [],
): AnswerCheck {
  // Some AI chats put the whole answer in one code block.
  const open = text.replace(/^```+(?:markdown|md)[ \t]*\n([\s\S]*)\n```+[ \t]*$/im, "$1");
  const marks = readDocument(open).flatMap((block) => marksOf(block));
  const names = needed.map(({ heading }) => readName(heading));
  // Plain items of a numbered list are the parts only when that finds more of them. A list of
  // one item, as "6. Documentation:", is a line of its own.
  const outside = findPlaces(marks.map((mark) => (mark.inList ? undefined : mark.reads)), names);
  const withLists = findPlaces(marks.map(({ reads }) => reads), names);
  const inPlainList = names.filter((_, i) => outside[i].length === 0 && withLists[i].length > 0);
  // One item more may only be a word in a list, unless no part is found without it.
  const isList = inPlainList.length > 1 || outside.every((at) => at.length === 0);
  const places = isList ? withLists : outside;

  const found = needed.map(({ heading, optional }, i) => ({ heading, optional, at: places[i] }));
  const present = found.filter(({ at }) => at.length > 0);
  // The part a blank is in: the last one before it, unless another heading of the same or a
  // higher level came after.
  const partAt = (place: number) => {
    let highest = Infinity;
    for (let at = place; at >= 0; at--) {
      const { level } = marks[at];
      const part = present.find((one) => one.at.includes(at));
      if (part) return highest > (level ?? 6) ? part.heading : undefined;
      if (level) highest = Math.min(highest, level);
    }
  };
  const photosLeft = [...hasPhotos];
  const isFilled = (at: number) => {
    const photo = photosLeft.indexOf(partAt(at) ?? "");
    if (photo >= 0) photosLeft.splice(photo, 1);
    return photo >= 0;
  };
  return {
    ...(needed.every(({ optional }) => optional) && { noNeeded: true as const }),
    missing: found
      .filter(({ heading, at, optional }) => at.length === 0 && !optional && !hasPhotos.includes(heading))
      .map(({ heading }) => heading),
    order: isInOrder(present.map(({ at }) => at))
      ? []
      : [...present].sort((a, b) => a.at[0] - b.at[0]).map(({ heading }) => heading),
    blanks: marks.flatMap(({ blank }, at) =>
      blank === undefined || isFilled(at) ? [] : [blank],
    ),
  };
}

// The lines that name each part. A line is for one part only: the one with the longest name
// that fits it.
function findPlaces(lines: (Reading[] | undefined)[], names: Name[]): number[][] {
  const isShared = (name: Name) =>
    name.rest !== "" && names.filter(({ rest }) => rest === name.rest).length > 1;
  const best = lines.map((reads) => {
    const fits = (start: boolean) =>
      names
        .filter((name) => reads?.some((read) => matches(read, name, start)))
        .sort((a, b) => b.rest.length - a.rest.length)[0];
    return fits(false)?.rest ? fits(false) : fits(true);
  });
  const isFor = (name: Name, at: number) =>
    best[at] === name || (isShared(name) && best[at]?.rest === name.rest);
  const places = names.map((name, i) => {
    const twins = names.filter(({ rest, number }) => rest === name.rest && number === name.number);
    // Two parts with the very same heading take turns.
    const turn = names.slice(0, i).filter((one) => twins.includes(one)).length;
    return lines.flatMap((reads, at) =>
      isFor(name, at) &&
      (!isShared(name) ||
        reads?.some((read) => read.names.some(({ number }) => number === name.number)))
        ? [at]
        : [],
    ).filter((_, nth) => nth % twins.length === turn);
  });
  // "A. Activity" and "B. Activity", both written as "Activity", or as "1. Activity" and
  // "2. Activity": the lines that no part has yet go to the parts with none, one each.
  names.forEach((name, i) => {
    if (places[i].length > 0 || !isShared(name)) return;
    const free = lines.findIndex(
      (_, at) => isFor(name, at) && !places.some((taken) => taken.includes(at)),
    );
    if (free >= 0) places[i] = [free];
  });
  return places;
}

// An answer with several problems names a part more than once, and may leave out a step in one
// of them, or say the formula once for all. So the order says nothing there.
const isInOrder = (places: number[][]) =>
  places.some((at) => at.length > 1) ||
  places.every(([at], i) => i === 0 || at > places[i - 1][0]);

// One way to read a line. `open`: it can say more than the name, as in "Key ideas (Lesson 1)"
// or "Problem: late orders". `names`: "1. I. Objectives" has two numbers, so two names.
type Reading = { names: Name[]; open: boolean };

// What the check looks at, in the order of the answer: a line that can name a part, with the
// ways to read it, or a blank, with what it asks for. `inList`: a plain item of a
// list. `level`: of a heading.
type Mark = { level?: number; reads?: Reading[]; inList?: boolean; blank?: string };

// A heading, a line of its own, a start in bold, and the start of an item in a numbered list
// can name a part. A code block has no names and no blanks.
function marksOf(block: Block): Mark[] {
  const read = (text: string, open: boolean) => ({ names: readNames(text), open });
  switch (block.type) {
    case "heading":
      return [
        { level: block.level, reads: [read(plainText(block.runs), true)] },
        ...blanksOf(block.runs),
      ];
    case "paragraph":
      return [
        ...linesOf(block.runs).map((runs) => {
          // An emoji can stand before the bold.
          const from = Math.max(runs.findIndex(({ text }) => /[\p{L}\p{N}]/u.test(text)), 0);
          const rest = runs.slice(from);
          const end = rest.findIndex(({ bold }) => !bold);
          const bold = end < 0 ? rest : rest.slice(0, end);
          // "**Examples** of cells are many." is a sentence.
          const isLabel =
            /[:.–—-]\s*$/.test(plainText(bold)) ||
            !/^\s*[\p{L}\p{N}]/u.test(plainText(rest.slice(bold.length)));
          return {
            reads: [
              ...(bold.length > 0 && isLabel ? [read(plainText(bold), true)] : []),
              read(plainText(runs), false),
              // "Examples: a leaf."
              read(/^[^:]*(?=:\s)/.exec(plainText(runs))?.[0] ?? "", false),
            ],
          };
        }),
        ...blanksOf(block.runs),
      ];
    case "list":
      return block.items.flatMap(({ label, ticked, blocks }) => {
        const isNumbered = ticked === undefined && /[\p{L}\p{N}]/u.test(label);
        const { number } = readName(`${label} x`);
        return blocks.flatMap((inner, i) =>
          marksOf(inner).flatMap(({ reads, blank }, at): Mark[] => {
            if (blank !== undefined) return [{ blank }];
            if (ticked !== undefined || i > 0 || !reads) return [];
            // Text right under a list, with no empty line between, is read as part of its last item.
            if (at > 0) return [{ reads }];
            // "- Key ideas" is an item. "- **Key ideas:** ..." is a label.
            const isLabel = reads.some(({ open }) => open);
            if (!isNumbered) return isLabel ? [{ reads: reads.filter(({ open }) => open) }] : [];
            const numbered = reads.map(({ names, open }) => ({
              names: names.map((name) => ({ ...name, number: name.number ?? number })),
              open,
            }));
            return [{ reads: numbered, inList: !isLabel && block.items.length > 1 }];
          }),
        );
      });
    case "quote":
      return block.blocks.flatMap(marksOf).filter(({ blank }) => blank !== undefined);
    case "table":
      return [...(block.header ?? []), ...block.rows.flat()].flatMap(blanksOf);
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

// Read over all runs, since bold text or a formula inside a blank splits it.
function blanksOf(runs: Run[]): Mark[] {
  const text = runs
    .map(({ text, math, code }) => {
      // `board[blank]` in inline code is no mark, but "[BLANK: name]" is.
      if (code) return /^\[BLANK:/.test(text) ? text : text.replace(/[[\]]/g, " ");
      return math ? text.replace(/(\[BLANK\b[^\]]*\])|[[\]]/gi, (_, mark) => mark ?? " ") : text;
    })
    .join("");
  return [...text.matchAll(/\[BLANK\b\s*:?([^\]]*)\]/gi)].map(([, name]) => ({
    blank: name.trim().slice(0, MAX_BLANK),
  }));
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
        /^(?:\s*[(:,–—]|\s+-)/.test(rest.slice(wanted.rest.length)))
    );
  });

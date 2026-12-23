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

export function checkAnswer(text: string, needed: NeededHeading[]): AnswerCheck {
  const blocks = readDocument(text);
  const lines = blocks.flatMap(headingLines);
  const names = needed.map(({ heading }) => readName(heading));
  const found = needed.map(({ heading, optional }, i) => {
    const same = names.filter(({ rest }) => rest === names[i].rest);
    const at = lines.flatMap((line, at) =>
      namesPart(line, names[i], same.length > 1) ? [at] : [],
    );
    if (at.length > 0 || same.length === 1) return { heading, optional, at };
    // "A. Activity" and "B. Activity", both written as "Activity": each heading counts once.
    const plain = lines.flatMap((line, at) =>
      line.names.every(({ number }) => !number) && namesPart(line, names[i]) ? [at] : [],
    );
    return { heading, optional, at: plain.slice(same.indexOf(names[i])).slice(0, 1) };
  });
  const present = found.filter(({ at }) => at.length > 0);
  return {
    missing: found.filter(({ at, optional }) => at.length === 0 && !optional).map(({ heading }) => heading),
    order: isInOrder(present.map(({ at }) => at))
      ? []
      : [...present].sort((a, b) => a.at[0] - b.at[0]).map(({ heading }) => heading),
    blanks: blocks.flatMap(runsOf).flatMap(({ blank, text }) =>
      blank ? [text.replace(/^\[BLANK\b\s*:?|\]$/gi, "").trim().slice(0, MAX_BLANK)] : [],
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

// `open`: it can say more than the name, as in "Key ideas (Lesson 1)" or "Problem: late orders".
// `names`: what it can be read as, since "1. I. Objectives" has two numbers.
type HeadingLine = { names: Name[]; open: boolean };

// The lines that can name a part: a heading, a line of its own, a start in bold, or the start
// of an item in a numbered list. A code block names none.
function headingLines(block: Block): HeadingLine[] {
  const line = (text: string, open: boolean) => ({ names: readNames(text), open });
  switch (block.type) {
    case "heading":
      return [line(plainText(block.runs), true)];
    case "paragraph": {
      const bold = block.runs.slice(0, block.runs.findIndex((run) => !run.bold) >>> 0);
      return [
        ...(bold.length > 0 ? [line(plainText(bold), true)] : []),
        ...plainText(block.runs).split("\n").map((text) => line(text, false)),
      ];
    }
    case "list":
      return block.items.flatMap(({ label, ticked, blocks: [first] }) =>
        ticked === undefined && /[\p{L}\p{N}]/u.test(label) && first
          ? headingLines(first).map(({ names, open }) => ({
              names: names.map((name) => ({
                ...name,
                number: name.number ?? readName(`${label} x`).number,
              })),
              open,
            }))
          : [],
      );
    default:
      return [];
  }
}

const runsOf = (block: Block): Run[] => {
  switch (block.type) {
    case "heading":
    case "paragraph":
      return block.runs;
    case "list":
      return block.items.flatMap(({ blocks }) => blocks.flatMap(runsOf));
    case "quote":
      return block.blocks.flatMap(runsOf);
    case "table":
      return [...(block.header ?? []), ...block.rows.flat()].flat();
    default:
      return [];
  }
};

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

const namesPart = ({ names, open }: HeadingLine, wanted: Name, sameNumber = false) =>
  names.some(({ word, number, rest }) => {
    // "Part I: Reading" for the part "Part I", but not item 1 of a list.
    if (wanted.rest === "") return number === wanted.number && word === wanted.word;
    if (sameNumber && number !== wanted.number) return false;
    return (
      rest === wanted.rest ||
      (open && rest.startsWith(wanted.rest) && /^\s*[(:,–—-]/.test(rest.slice(wanted.rest.length)))
    );
  });

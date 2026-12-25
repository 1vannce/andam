import { plainText, readDocument, withoutWrapper, type Block, type Run } from "./document";
import type { TemplateSection } from "./template-sections";

// Compares an answer with its format, in plain code with no AI: headings that are not
// there or have nothing under them, parts in another order, and [BLANK: ...] marks still to
// fill. It only reads. It goes by headings, so it can miss things, and the page must say so.

// The heading an answer needs for one part. `optional`: the format does not always ask for
// it, so only its place is checked.
export type NeededHeading = { heading: string; optional?: true };

export type AnswerCheck = {
  missing: string[];
  // Headings that are there, with nothing under them.
  empty: string[];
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
  const marks = readDocument(withoutWrapper(text)).flatMap((block) => marksOf(block));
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
  // The order goes only by the names of the format.
  const renamed = findRenamed(marks, names, places);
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
  const linesOfPart = names.map((name, i) => {
    const other = renamed.get(name);
    return other === undefined ? places[i] : [other];
  });
  return {
    ...(needed.every(({ optional }) => optional) && { noNeeded: true as const }),
    missing: found
      .filter(
        ({ heading, at, optional }, i) =>
          at.length === 0 && !optional && !hasPhotos.includes(heading) && !renamed.has(names[i]),
      )
      .map(({ heading }) => heading),
    empty: found.flatMap(({ heading, at }, i) => {
      if (hasPhotos.includes(heading)) return [];
      // "## Test items" and then "## Directions", which comes before it in the format, can
      // both be about the same items.
      const later = new Set(linesOfPart.slice(i + 1).flat());
      const other = renamed.get(names[i]);
      if (other !== undefined) return isEmpty(marks, other, later) ? [marks[other].line!] : [];
      const left = at.filter(
        (place) => saysOnly(marks[place], names[i]) && isEmpty(marks, place, later),
      );
      // A plain line with the name can also be in a list of the parts at the top.
      const isLeftEmpty =
        left.some((place) => marks[place].level) || (left.length > 0 && left.length === at.length);
      return isLeftEmpty ? [heading] : [];
    }),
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

// A heading is empty when the next thing is a later part, a higher heading or the end. After
// another heading of its level it can be the name of a group: "## Procedure", "## Step 1".
// A line that is no heading is empty only right before a later part, or at the end.
function isEmpty(marks: Mark[], at: number, later: Set<number>) {
  const { level, inList } = marks[at];
  const next = marks[at + 1];
  if (inList) return false;
  if (!next) return true;
  if (level && next.level) return next.level < level || (next.level === level && later.has(at + 1));
  return !level && later.has(at + 1);
}

// Whether a line has the name of the part and nothing else: not "Problem: late orders", and not
// "Checked by: ______", which has a line to write on.
const saysOnly = ({ line = "" }: Mark, name: Name) => {
  if (line.length > MAX_NAME) return false;
  const [, text] = /^(.*?)(?:\s*\([^()]*\))?[\s:.–—\p{Extended_Pictographic}\uFE0F-]{0,4}$/u.exec(line) ?? [];
  return (
    text !== undefined &&
    /[\p{L}\p{N})]$/u.test(text) &&
    matches({ names: readNames(text), open: false }, name)
  );
};

// Words that say nothing on their own, in the languages of the app.
const SMALL_WORDS = new Set("a an the of my your our and mga ang sa ng nga ug at".split(" "));
// "Worked examples" are examples. "Non-examples" and "Safety procedures" may be another part.
const PLAIN_START = /^(?:learning|worked|sample|final|brief|short) /;
// Common names for the same part. A list, since a word they share is not enough: "Equity" in a
// balance sheet is not the "Statement of changes in equity", nor is "Answer" an answer key.
const SAME_PART = [
  ["answer key", "answers", "key answers", "key to correction"],
  ["references", "reference list", "list of references", "bibliography", "works cited", "sources"],
  ["objectives", "goals", "learning goals"],
  ["statement of the problem", "problem statement", "the problem", "problem"],
  ["explained simply", "simple explanation"],
  ["quick check", "check yourself", "check your understanding"],
];

// "Answers" and "Answer" are one word here.
const wordsOf = (name: string) =>
  (name.match(/[\p{L}\p{N}']+/gu) ?? [])
    .filter((word) => !SMALL_WORDS.has(word))
    .map((word) => word.replace(/ies$/, "y").replace(/(?<![sui])s$/, ""));

// Whether a heading is another name for a part: the same words ("Conclusions"), a word before
// them that changes little ("Worked examples"), or a name in the list above.
function isOtherName(heading: string, part: string) {
  if (SAME_PART.some((same) => same.includes(heading) && same.includes(part))) return true;
  const [has, wants] = [wordsOf(heading), wordsOf(part)];
  if (wants.length === 0) return false;
  return (
    [...has].sort().join(" ") === [...wants].sort().join(" ") ||
    (PLAIN_START.test(has.join(" ")) && has.slice(1).join(" ") === wants.join(" "))
  );
}

// The one line that is another name for each part with no line of its own. It is written as the
// parts that are there are, as a heading of their size or in bold, and it stands where the
// format has the part. So "**Answer**" inside the test items is no answer key, and the title of
// the answer is no part. A line that fits two parts, or is there twice, says nothing.
function findRenamed(marks: Mark[], names: Name[], places: number[][]) {
  const renamed = new Map<Name, number>();
  const taken = new Set(places.flat());
  // 0 is a line in bold. Each part counts once for a size, and a heading before bold.
  const sizes = places.map((at) => new Set(at.map((place) => marks[place].level ?? 0)));
  const count = (size: number) => sizes.filter((of) => of.has(size)).length;
  const usual = [1, 2, 3, 4, 5, 6, 0].sort((a, b) => count(b) - count(a))[0];
  if (taken.size === 0) return renamed;
  const lines = marks.map(({ line = "", isBold, level = 0 }, at) =>
    level === usual && (level || isBold) && !taken.has(at)
      ? readName(line.slice(0, MAX_NAME).replace(/\s*\([^()]*\)[\s:.]*$/, "")).rest
      : "",
  );
  const times = new Map<string, number>();
  for (const line of lines) times.set(line, (times.get(line) ?? 0) + 1);
  lines.forEach((line, at) => {
    if (!line || times.get(line)! > 1) return;
    const fits = names.flatMap(({ rest }, i) => (isOtherName(line, rest) ? [i] : []));
    const [part] = fits;
    if (fits.length !== 1 || places[part].length > 0 || renamed.has(names[part])) return;
    const isInPlace =
      places.slice(0, part).flat().every((other) => other < at) &&
      places.slice(part + 1).flat().every((other) => other > at);
    if (isInPlace) renamed.set(names[part], at);
  });
  return renamed;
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
// ways to read it, a blank, with what it asks for, or `{}` for anything else that is there.
// `inList`: a plain item of a list. `level`: of a heading. `line`: its text as it is.
// `isBold`: all of a line.
type Mark = {
  level?: number;
  reads?: Reading[];
  inList?: boolean;
  line?: string;
  isBold?: boolean;
  blank?: string;
};

// A heading, a line of its own, a start in bold, and the start of an item in a numbered list
// can name a part. A code block has no names and no blanks.
function marksOf(block: Block): Mark[] {
  const read = (text: string, open: boolean) => ({ names: readNames(text), open });
  switch (block.type) {
    case "heading":
      return [
        {
          level: block.level,
          line: plainText(block.runs).trim(),
          reads: [read(plainText(block.runs), true)],
        },
        ...blanksOf(block.runs),
      ];
    case "paragraph":
      return [
        ...linesOf(block.runs).flatMap((runs): Mark[] => {
          if (!plainText(runs).trim()) return [];
          // An emoji can stand before the bold.
          const from = Math.max(runs.findIndex(({ text }) => /[\p{L}\p{N}]/u.test(text)), 0);
          const rest = runs.slice(from);
          const end = rest.findIndex(({ bold }) => !bold);
          const bold = end < 0 ? rest : rest.slice(0, end);
          // "**Examples** of cells are many." is a sentence.
          const isLabel =
            /[:.–—-]\s*$/.test(plainText(bold)) ||
            !/^\s*[\p{L}\p{N}]/u.test(plainText(rest.slice(bold.length)));
          return [{
            line: plainText(runs).trim(),
            isBold: end < 0,
            reads: [
              ...(bold.length > 0 && isLabel ? [read(plainText(bold), true)] : []),
              read(plainText(runs), false),
              // "Examples: a leaf."
              read(/^[^:]*(?=:\s)/.exec(plainText(runs))?.[0] ?? "", false),
            ],
          }];
        }),
        ...blanksOf(block.runs),
      ];
    case "list":
      return block.items.flatMap(({ label, ticked, blocks }) => {
        const isNumbered = ticked === undefined && /[\p{L}\p{N}]/u.test(label);
        const { number } = readName(`${label} x`);
        return blocks.flatMap((inner, i) =>
          marksOf(inner).flatMap((mark, at): Mark[] => {
            const { reads } = mark;
            if (ticked !== undefined || i > 0 || !reads) return [withoutName(mark)];
            // Text right under a list, with no empty line between, is read as part of its last item.
            if (at > 0) return [mark];
            // "- Key ideas" is an item. "- **Key ideas:** ..." is a label.
            const isLabel = reads.some(({ open }) => open);
            if (!isNumbered) {
              return [isLabel ? { ...mark, reads: reads.filter(({ open }) => open) } : withoutName(mark)];
            }
            const numbered = reads.map(({ names, open }) => ({
              names: names.map((name) => ({ ...name, number: name.number ?? number })),
              open,
            }));
            return [{ ...mark, reads: numbered, inList: !isLabel && block.items.length > 1 }];
          }),
        );
      });
    case "quote":
      return block.blocks.flatMap(marksOf).map(withoutName);
    case "table":
      return [{}, ...[...(block.header ?? []), ...block.rows.flat()].flatMap(blanksOf)];
    case "rule":
      return [];
    default:
      return [{}];
  }
}

// Something is there, but it cannot name a part.
const withoutName = ({ blank }: Mark): Mark => ({ blank });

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

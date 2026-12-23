import { plainText, readDocument, type Block } from "./document";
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
    const named = /\bthe heading "([^"]+)"/i.exec(instructions)?.[1];
    const heading = named ?? title;
    if (/\b(?:write|include|add) (?:it|them|this) (?:only )?if\b|\bskip this\b/i.test(instructions)) {
      return [{ heading, optional: true }];
    }
    return [named || section.blank || !isKnown(section) ? { heading } : { heading, optional: true }];
  });
}

export function checkAnswer(text: string, needed: NeededHeading[]): AnswerCheck {
  const lines = readDocument(text).flatMap(headingLines);
  const found = needed.map(({ heading, optional }) => ({
    heading,
    optional,
    at: lines.findIndex((line) => startsWith(line, heading)),
  }));
  const present = found.filter(({ at }) => at >= 0);
  const inOrder = present.every(({ at }, i) => i === 0 || at >= present[i - 1].at);
  return {
    missing: found.filter(({ at, optional }) => at < 0 && !optional).map(({ heading }) => heading),
    order: inOrder ? [] : [...present].sort((a, b) => a.at - b.at).map(({ heading }) => heading),
    blanks: [...text.matchAll(/\[BLANK\b:?([^\]]*)\]/gi)].map(([, what]) => what.trim()),
  };
}

type HeadingLine = { text: string; heading: boolean };

// The lines that can name a part: a heading, or a line that starts in bold or is short. A
// numbered line, such as "6. Answer key", is read as a list of one.
function headingLines(block: Block): HeadingLine[] {
  if (block.type === "heading") return [{ text: plain(plainText(block.runs)), heading: true }];
  if (block.type === "paragraph") {
    const bold = block.runs[0]?.bold ? plainText([block.runs[0]]) : undefined;
    return [plainText(block.runs), bold].flatMap((text) =>
      text && !text.includes("\n") ? [{ text: plain(text), heading: false }] : [],
    );
  }
  if (block.type === "list" && block.items.length === 1 && block.items[0].ticked === undefined) {
    return block.items[0].blocks.slice(0, 1).flatMap(headingLines);
  }
  return [];
}

// "## 8. Data tables:", "VIII. Data Tables" and "**Data tables**" all read "data tables".
const plain = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/^(?:part\s+)?(?:\d+|[ivxlc]+|[a-z])[.):]\s+/, "")
    .replace(/\s*[:.]\s*$/, "")
    .replace(/\s*&\s*/g, " and ")
    .replace(/\s+/g, " ");

// A real heading can say more, as in "Key ideas (Lesson 1)" or "Problem: late orders".
function startsWith({ text, heading }: HeadingLine, name: string) {
  const wanted = plain(name);
  return text === wanted || (heading && text.startsWith(wanted) && /^\s*[(:,–—-]/.test(text.slice(wanted.length)));
}

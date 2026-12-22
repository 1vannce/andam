import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  StateEffect,
  StateField,
  Transaction,
  type EditorState,
  type TransactionSpec,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

// What each button above a note does (src/components/note-editor.tsx). A note is plain
// Markdown, so a button only adds or takes out marks. It never changes the words.

export type NoteMark =
  | "bold"
  | "italic"
  | "heading"
  | "list"
  | "checklist"
  | "quote"
  | "link"
  | "math";

export function toggleMark(state: EditorState, mark: NoteMark): TransactionSpec {
  switch (mark) {
    case "bold":
      return toggleAround(state, "**", "StrongEmphasis");
    case "italic":
      return toggleAround(state, "*", "Emphasis");
    case "math":
      return toggleAround(state, "$", "InlineMath");
    case "link":
      return toggleLink(state);
    case "quote":
      return toggleQuote(state);
    default:
      return toggleStart(state, mark);
  }
}

// Marks a button put in with nothing between them yet, such as "****", and where they are
// now. Left like that they would stay in the note, where they mark nothing.
type Empty = { from: number; to: number; marks: string };
const putEmpty = StateEffect.define<{ from: number; to: number }>();

export const emptyMarks = StateField.define<Empty | null>({
  create: () => null,
  update(last, { changes, effects, startState, newDoc }) {
    const now = last && {
      ...last,
      from: changes.mapPos(last.from, 1),
      to: changes.mapPos(last.to, -1),
    };
    const put = effects.find((effect) => effect.is(putEmpty))?.value;
    if (!put) return now;
    // A second button inside the first one's marks, as in "**" and then "*".
    const both =
      last !== null &&
      now !== null &&
      now.from < put.from &&
      put.to < now.to &&
      startState.sliceDoc(last.from, last.to) === last.marks;
    const { from, to } = both ? now : put;
    return { from, to, marks: newDoc.sliceString(from, to) };
  },
});

// Takes them out if they are still empty and the cursor has left them, or right `now`.
export function takeOutEmpty(state: EditorState, now = false): TransactionSpec | null {
  const empty = state.field(emptyMarks, false);
  if (!empty || empty.from >= empty.to) return null;
  const { from, to, marks } = empty;
  if (state.sliceDoc(from, to) !== marks) return null;
  const { main } = state.selection;
  if (!now && main.from > from && main.to < to) return null;
  return { changes: { from, to }, annotations: Transaction.addToHistory.of(false) };
}

// The note as it is kept: without marks that are still empty.
export function textOf(state: EditorState): string {
  const change = takeOutEmpty(state, true);
  return (change ? state.update(change).state : state).doc.toString();
}

type Change = { from: number; to?: number; insert?: string };

// The start of a line: quote marks, spaces, then a list mark with its tick box, or a heading.
const LINE_START =
  /^((?: {0,3}> ?)*)( *)(?:(?:[-*+]|\d{1,9}[.)])(?: \[[ xX]\])?(?: +|$)|#{1,6}(?: +|$))?/;

// The lines of the selection. Blank ones are left out, unless there is nothing else.
function linesOf(state: EditorState) {
  const { from, to } = state.selection.main;
  const lines = [];
  for (let at = from; ; ) {
    const line = state.doc.lineAt(at);
    lines.push(line);
    if (line.to >= to) break;
    at = line.to + 1;
  }
  const filled = lines.filter(({ text }) => text.trim());
  return filled.length > 0 ? filled : lines.slice(0, 1);
}

// After a change, the cursor stays after what was added in front of it.
function withSelection(state: EditorState, specs: Change[]): TransactionSpec {
  const changes = state.changes(specs);
  const { anchor, head } = state.selection.main;
  return {
    changes,
    selection: EditorSelection.single(changes.mapPos(anchor, 1), changes.mapPos(head, 1)),
    scrollIntoView: true,
    userEvent: "input",
  };
}

// The mark that `text` starts with, such as "- " or "## ", and where it is.
function startOf(text: string) {
  const [all, quote, indent] = LINE_START.exec(text)!;
  const from = quote.length + indent.length;
  return { quote, from, to: all.length, mark: text.slice(from, all.length) };
}

const KINDS = {
  heading: { is: /^#/, next: "# " },
  list: { is: /^(?:[-*+]|\d{1,9}[.)])(?! *\[)/, next: "- " },
  checklist: { is: /\[/, next: "- [ ] " },
};

// A heading goes from big to small, then back to plain text. A list or a tick box is on
// or off. One takes the place of the other.
function toggleStart(state: EditorState, kind: keyof typeof KINDS): TransactionSpec {
  const lines = linesOf(state).map((line) => ({ line, start: startOf(line.text) }));
  const { is } = KINDS[kind];
  let next = lines.every(({ start }) => is.test(start.mark)) ? "" : KINDS[kind].next;
  if (kind === "heading" && !next) {
    const level = lines[0].start.mark.trim().length;
    next = level < 3 ? `${"#".repeat(level + 1)} ` : "";
  }
  return withSelection(
    state,
    lines
      // A line that is a list already keeps its own mark, such as "1.".
      .filter(({ start }) => kind === "heading" || !next || !is.test(start.mark))
      .map(({ line, start }) => ({
        from: line.from + start.from,
        to: line.from + start.to,
        insert: next,
      })),
  );
}

function toggleQuote(state: EditorState): TransactionSpec {
  const lines = linesOf(state);
  const quoted = lines.every(({ text }) => /^ {0,3}>/.test(text));
  return withSelection(
    state,
    lines.map(({ from, text }) =>
      quoted
        ? { from, to: from + /^ {0,3}> ?/.exec(text)![0].length }
        : { from, insert: "> " },
    ),
  );
}

// The part of the text with this mark that holds all of `from` to `to`, if any.
function around(state: EditorState, name: string, from: number, to: number) {
  const tree = ensureSyntaxTree(state, state.doc.lineAt(to).to, 100) ?? syntaxTree(state);
  for (const side of [1, -1] as const) {
    let node: SyntaxNode | null = tree.resolveInner(side === 1 ? from : to, side);
    for (; node; node = node.parent) {
      if (node.name === name && node.from <= from && node.to >= to) return node;
    }
  }
  return null;
}

// Marks on both sides of the selection, or of the word at the cursor. Each line gets its
// own, since a mark cannot go over the end of a paragraph or a list item.
function toggleAround(state: EditorState, mark: string, name: string): TransactionSpec {
  const { doc, selection } = state;
  const { main } = selection;
  const size = mark.length;

  // Whether the marks are typed right outside these places. More of the same sign beside
  // them is another mark, as in "**" around "*".
  const signs = (from: number, to: number) => doc.sliceString(Math.max(from, 0), to);
  const typedAround = (from: number, to: number) =>
    signs(from - size, from) === mark &&
    signs(to, to + size) === mark &&
    signs(from - size - 1, from - size) !== mark[0] &&
    signs(to + size, to + size + 1) !== mark[0];

  // Right after the button was tapped with nothing selected: take the empty marks out.
  if (main.empty && typedAround(main.from, main.to)) {
    return withSelection(state, [{ from: main.from - size, to: main.to + size }]);
  }

  const word = main.empty ? state.wordAt(main.head) : main;
  if (!word) {
    const inside = around(state, name, main.from, main.to);
    if (inside) return withSelection(state, marksOf(inside));
    return {
      changes: { from: main.from, insert: mark + mark },
      selection: { anchor: main.from + size },
      effects: putEmpty.of({ from: main.from, to: main.from + 2 * size }),
      scrollIntoView: true,
      userEvent: "input",
    };
  }

  const ranges: { from: number; to: number }[] = [];
  for (let at = word.from; at <= word.to; ) {
    const line = doc.lineAt(at);
    let from = Math.max(word.from, line.from + startOf(line.text).to);
    let to = Math.min(word.to, line.to);
    while (from < to && /\s/.test(doc.sliceString(from, from + 1))) from++;
    while (from < to && /\s/.test(doc.sliceString(to - 1, to))) to--;
    if (from < to) ranges.push({ from, to });
    at = line.to + 1;
  }
  const found = ranges.map(({ from, to }) => around(state, name, from, to));
  const on = found.length > 0 && found.every(Boolean);
  // Marks that Markdown does not read as marks, such as the "$" in "$x$2".
  const [only] = ranges;
  const loose = !on && ranges.length === 1 && typedAround(only.from, only.to);
  const changes = state.changes(
    loose
      ? [
          { from: only.from - size, to: only.from },
          { from: only.to, to: only.to + size },
        ]
      : on
      ? // Two lines of one paragraph can share their marks, and each comes out once.
        [...new Map(found.map((node) => [node!.from, node!])).values()].flatMap(marksOf)
      : ranges
          .filter((_, i) => !found[i])
          .flatMap(({ from, to }) => [
            { from, insert: mark },
            { from: to, insert: mark },
          ]),
  );
  // The selection, or the cursor, stays inside the marks. A space at its edge is left out.
  const inside = (at: number) => {
    const { from, to } = only && ranges.length === 1 ? only : word;
    const place = Math.min(Math.max(at, from), to);
    return changes.mapPos(place, place === from ? 1 : -1);
  };
  return {
    changes,
    selection: EditorSelection.single(inside(main.anchor), inside(main.head)),
    scrollIntoView: true,
    userEvent: "input",
  };
}

// The first and last piece of a marked part are its marks.
const marksOf = ({ firstChild, lastChild }: SyntaxNode): Change[] =>
  [firstChild!, lastChild!].map(({ from, to }) => ({ from, to }));

const ADDRESS = /^(?:https?:\/\/|www\.)\S+$/;

function toggleLink(state: EditorState): TransactionSpec {
  const { from, to } = state.selection.main;
  const link = around(state, "Link", from, to);
  // "[", "]", "(" and ")". Without the last two it is text, as in "[BLANK: name]".
  const marks = link?.getChildren("LinkMark") ?? [];
  if (link && marks.length === 4) {
    // Only the words stay. A link with no words keeps its address.
    const words = { from: marks[0].to, to: marks[1].from };
    const kept = words.from < words.to ? words : (link.getChild("URL") ?? words);
    return withSelection(state, [
      { from: link.from, to: kept.from },
      { from: kept.to, to: link.to },
    ]);
  }
  const text = state.sliceDoc(from, to);
  const [insert, cursor] = ADDRESS.test(text)
    ? [`[](${text})`, 1]
    : [`[${text}]()`, text ? text.length + 3 : 1];
  return {
    changes: { from, to, insert },
    selection: { anchor: from + cursor },
    effects: text ? [] : putEmpty.of({ from, to: from + insert.length }),
    scrollIntoView: true,
    userEvent: "input",
  };
}

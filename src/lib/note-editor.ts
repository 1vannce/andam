import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  commonmarkLanguage,
  deleteMarkupBackward,
  insertNewlineContinueMarkupCommand,
  pasteURLAsLink,
} from "@codemirror/lang-markdown";
import { HighlightStyle, Language, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { EditorState, RangeSet, type Range, type StateCommand } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  keymap,
  placeholder,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { Tag, tags } from "@lezer/highlight";
import { GFM, type MarkdownConfig, type MarkdownParser } from "@lezer/markdown";
import { DISPLAY_MATH, INLINE_MATH, isTickBox } from "./document";
import { emptyMarks, takeOutEmpty, textOf, toggleMark } from "./note-marks";

// The box a note is typed in: Markdown that looks laid out while it is typed. Marks such
// as ** and # are hidden until the cursor is at them, and the text itself never changes.
// Load it only with import(), since CodeMirror is big. The React part is in
// src/components/note-editor.tsx, and what the buttons do in ./note-marks.ts.

const formula = Tag.define();
type SyntaxNode = ReturnType<typeof syntaxTree>["topNode"];

// The parts that saved work reads in its own way (src/lib/document.ts), read the same here.
const likeSavedWork: MarkdownConfig = {
  defineNodes: [
    { name: "InlineMath", style: { "InlineMath/...": formula } },
    { name: "MathMark", style: tags.processingInstruction },
  ],
  parseInline: [
    {
      // $...$ and $$...$$. Nothing inside is read as Markdown.
      name: "InlineMath",
      before: "Escape",
      parse(cx, next, pos) {
        if (next !== 36) return -1;
        const rest = cx.slice(pos, cx.end);
        const found = DISPLAY_MATH.exec(rest) ?? INLINE_MATH.exec(rest);
        if (!found?.[1].trim()) return -1;
        const end = pos + found[0].length;
        const size = rest.startsWith("$$") ? 2 : 1;
        return cx.addElement(
          cx.elt("InlineMath", pos, end, [
            cx.elt("MathMark", pos, pos + size),
            cx.elt("MathMark", end - size, end),
          ]),
        );
      },
    },
    {
      // "2*3*4" is a product, not a slanted 3. In "*F*(2, 27)" the second star ends a slant.
      name: "Product",
      before: "Emphasis",
      parse(cx, next, pos) {
        if (next !== 42 || pos === cx.offset) return -1;
        const inProduct = /^[\p{L}\p{N})\]]\*[\p{L}\p{N}(]/u.test(
          cx.slice(pos - 1, Math.min(pos + 2, cx.end)),
        );
        const slantOpen = /(?:^|[^\p{L}\p{N})\]*])(?:\*\*)?\*(?![\s*])[^*]*$/u.test(
          cx.slice(cx.offset, pos),
        );
        return inProduct && !slantOpen ? pos + 1 : -1;
      },
    },
  ],
};

// Not CodeMirror's own `markdown()`: it closes a typed HTML tag by itself, which adds text.
export const noteLanguage = new Language(
  commonmarkLanguage.data,
  (commonmarkLanguage.parser as MarkdownParser).configure([GFM, likeSavedWork]),
  [],
  "markdown",
);

const nextItem = insertNewlineContinueMarkupCommand({ nonTightLists: false });

// Enter goes on with a list or a quote. On an empty item it ends the list, with a blank
// line after it: in Markdown, text right under a list is still a part of its last item.
export const continueList: StateCommand = ({ state, dispatch }) =>
  nextItem({
    state,
    dispatch(change) {
      const { doc, selection } = change.state;
      const line = doc.lineAt(selection.main.head);
      const ended =
        doc.lines === state.doc.lines &&
        !line.text &&
        line.number > 1 &&
        doc.line(line.number - 1).text.trim();
      if (!ended) return dispatch(change);
      dispatch(
        state.update({
          changes: change.changes.compose(
            change.state.changes({ from: line.from, insert: state.lineBreak }),
          ),
          selection: { anchor: line.from + 1 },
          scrollIntoView: true,
          userEvent: "input",
        }),
      );
    },
  });

// The same sizes as on the saved page (src/components/document-view.tsx).
const looks = HighlightStyle.define([
  { tag: tags.heading, class: "font-semibold" },
  { tag: tags.heading1, class: "text-2xl font-semibold" },
  { tag: tags.heading2, class: "text-xl font-semibold" },
  { tag: tags.strong, class: "font-semibold" },
  { tag: tags.emphasis, class: "italic" },
  { tag: tags.strikethrough, class: "line-through" },
  { tag: [tags.monospace, formula], class: "font-mono" },
  { tag: [tags.processingInstruction, tags.url], class: "text-muted-foreground" },
]);

class Bullet extends WidgetType {
  eq() {
    return true;
  }
  toDOM() {
    const bullet = document.createElement("span");
    bullet.textContent = "•";
    return bullet;
  }
}

// A tick box for "[ ]" or "[x]". A tap changes the mark in the text.
class Tick extends WidgetType {
  constructor(
    readonly checked: boolean,
    readonly label: string,
  ) {
    super();
  }
  eq(other: Tick) {
    return other.checked === this.checked && other.label === this.label;
  }
  toDOM(view: EditorView) {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = this.checked;
    box.setAttribute("aria-label", this.label);
    box.className = "mr-1 size-5 align-text-bottom accent-primary";
    // On the press, so the cursor and a phone's keyboard stay as they are.
    box.addEventListener("mousedown", (event) => event.preventDefault());
    box.addEventListener("click", (event) => {
      // The change below draws a new box with the right tick.
      event.preventDefault();
      const from = view.posAtDOM(box);
      const typed = view.state.sliceDoc(from, from + 3);
      if (!/^\[[ xX]\]$/.test(typed)) return;
      view.dispatch({
        changes: { from: from + 1, to: from + 2, insert: typed === "[ ]" ? "x" : " " },
        userEvent: "input",
      });
    });
    return box;
  }
  ignoreEvent() {
    return true;
  }
}

const hidden = Decoration.replace({});
const bullet = Decoration.replace({ widget: new Bullet() });
const quoteLine = Decoration.line({ class: "border-l-4 border-border" });
const linkWords = Decoration.mark({ class: "underline underline-offset-4" });

// What is drawn in place of the marks between `from` and `to`. A mark shows as typed when
// the cursor is at it, or on its line for a heading and a quote. Without `focused`, no
// mark has the cursor.
export function drawMarks(
  state: EditorState,
  visible: readonly { from: number; to: number }[],
  focused: boolean,
  tickLabel = "",
): DecorationSet {
  const { doc, selection } = state;
  const at = (from: number, to: number) =>
    focused && selection.ranges.some((range) => range.from <= to && range.to >= from);
  const onLine = (pos: number) => {
    const line = doc.lineAt(pos);
    return at(line.from, line.to);
  };
  const drawn: Range<Decoration>[] = [];
  // CodeMirror stops working when a mark is replaced over the end of a line.
  const replace = (drawing: Decoration, from: number, to: number) => {
    if (from < to && to <= doc.lineAt(from).to) drawn.push(drawing.range(from, to));
  };
  const hide = (from: number, to: number) => replace(hidden, from, to);
  // With the one space after the mark.
  const hideWithSpace = (from: number, to: number) =>
    hide(from, doc.sliceString(to, to + 1) === " " ? to + 1 : to);
  // The tick box of a list item, if saved work draws one there too.
  const boxOf = (item: SyntaxNode | null | undefined) => {
    if (!item) return null;
    // With no words after it yet, the box is only text to the Markdown reader.
    const text = item.getChild("ListMark")?.nextSibling;
    const alone =
      text?.name === "Paragraph" && /^\[[ xX]\]\s*$/.test(doc.sliceString(text.from, text.to));
    const box = alone
      ? { from: text.from, to: text.from + 3 }
      : item.getChild("Task")?.getChild("TaskMarker");
    if (!box) return null;
    const texts = () =>
      (item.parent?.getChildren("ListItem") ?? []).map((other) =>
        doc.sliceString(other.getChild("ListMark")?.to ?? other.from, other.to),
      );
    return isTickBox(doc.sliceString(box.from, doc.lineAt(box.from).to), texts) ? box : null;
  };
  const quoted = new Set<number>();
  // A part can be in two visible pieces of a long note.
  const seen = new Set<string>();

  for (const { from, to } of visible) {
    syntaxTree(state).iterate({
      from,
      to,
      enter({ name, from, to, node }) {
        const key = `${name} ${from} ${to}`;
        if (seen.has(key)) return;
        seen.add(key);
        const parent = node.parent;
        switch (name) {
          case "HeaderMark":
            // Only the "#" in front. The line under a heading has the same name.
            if (parent?.name.startsWith("ATX") && parent.from === from && !onLine(from)) {
              hideWithSpace(from, to);
            }
            break;
          case "EmphasisMark":
          case "StrikethroughMark":
          case "CodeMark":
            if (parent && parent.name !== "FencedCode" && !at(parent.from, parent.to)) {
              hide(from, to);
            }
            break;
          case "QuoteMark":
            if (!onLine(from)) hideWithSpace(from, to);
            break;
          case "Blockquote":
            for (let line = doc.lineAt(from); ; line = doc.line(line.number + 1)) {
              quoted.add(line.from);
              if (line.to >= to) break;
            }
            break;
          case "ListMark": {
            if (parent?.parent?.name !== "BulletList") break;
            // A tick box can also be in a later paragraph of the same item.
            const box = boxOf(parent);
            const task = box && box.from <= doc.lineAt(from).to ? box : null;
            if (at(from, task ? task.to : to)) break;
            if (task) hide(from, task.from);
            else replace(bullet, from, to);
            break;
          }
          case "Paragraph":
          case "TaskMarker": {
            // A paragraph is one only when the box is all it has.
            const item = name === "Paragraph" ? parent : parent?.parent;
            if (item?.name !== "ListItem" || boxOf(item)?.from !== from) break;
            const mark = item?.getChild("ListMark");
            if (at(mark?.from ?? from, to)) break;
            const checked = doc.sliceString(from, to) !== "[ ]";
            replace(Decoration.replace({ widget: new Tick(checked, tickLabel) }), from, to);
            break;
          }
          case "Link": {
            // "[BLANK: name]" has no address, so it is text.
            const address = node.getChild("URL");
            const [open, close] = node.getChildren("LinkMark");
            if (!address || !close || open.to === close.from) break;
            drawn.push(linkWords.range(open.to, close.from));
            if (at(from, to) || doc.lineAt(close.from).to < to) break;
            hide(from, open.to);
            hide(close.from, to);
            break;
          }
        }
      },
    });
  }
  for (const from of quoted) drawn.push(quoteLine.range(from));
  return RangeSet.of(drawn, true);
}

const liveMarks = (tickLabel: string) =>
  ViewPlugin.fromClass(
    class {
      marks: DecorationSet;
      constructor(view: EditorView) {
        this.marks = drawMarks(view.state, view.visibleRanges, view.hasFocus, tickLabel);
      }
      update(update: ViewUpdate) {
        const { view, state } = update;
        if (
          update.docChanged ||
          update.selectionSet ||
          update.viewportChanged ||
          update.focusChanged ||
          syntaxTree(update.startState) !== syntaxTree(state)
        ) {
          this.marks = drawMarks(state, view.visibleRanges, view.hasFocus, tickLabel);
        }
      }
    },
    { decorations: ({ marks }) => marks },
  );

const theme = EditorView.theme({
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "inherit" },
  // Not a part of the screen's height, which changes with a phone's keyboard.
  ".cm-content": { minHeight: "var(--note-height, 25rem)", padding: "1rem 0", caretColor: "var(--foreground)" },
  ".cm-line": { padding: "0 1rem" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
});

export function openNoteEditor({
  parent,
  text,
  example,
  tickLabel,
  attributes,
  onChange,
}: {
  parent: HTMLElement;
  text: string;
  // Shown while the note is empty.
  example: string;
  // What a screen reader calls a tick box.
  tickLabel: string;
  // For the text box itself, such as its label.
  attributes: Record<string, string>;
  onChange: (text: string) => void;
}): EditorView {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc: text,
      extensions: [
        noteLanguage,
        pasteURLAsLink,
        syntaxHighlighting(looks),
        liveMarks(tickLabel),
        history(),
        keymap.of([
          { key: "Mod-b", run: pressMark("bold") },
          { key: "Mod-i", run: pressMark("italic") },
          // The marks do not go over two lines, and the new line comes after they are out.
          { key: "Enter", run: (view) => tidyMarks(view, true) && continueList(view) },
          { key: "Enter", run: continueList },
          { key: "Backspace", run: (view) => tidyMarks(view, true) },
          { key: "Backspace", run: deleteMarkupBackward },
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.lineWrapping,
        // Room for the bars above the text, and for the one at the bottom of a phone.
        EditorView.scrollMargins.of(() => ({ top: 128, bottom: 96 })),
        placeholder(example),
        // CodeMirror turns these off, but a note is words, not code.
        EditorView.contentAttributes.of({
          spellcheck: "true",
          autocorrect: "on",
          autocapitalize: "sentences",
          ...attributes,
        }),
        theme,
        emptyMarks,
        EditorView.updateListener.of(({ docChanged, selectionSet, state, view }) => {
          if (docChanged) onChange(textOf(state));
          if (docChanged || selectionSet) tidyMarks(view);
        }),
        EditorView.domEventHandlers({
          blur(_, view) {
            // A visit to another app, such as to copy an address for a link, is not leaving.
            if (view.root.activeElement !== view.contentDOM) tidyMarks(view, true);
          },
        }),
      ],
    }),
  });
}

function tidyMarks(view: EditorView, now = false): boolean {
  const change = takeOutEmpty(view.state, now);
  if (change) view.dispatch(change);
  return change !== null;
}

export const pressMark =
  (mark: Parameters<typeof toggleMark>[1]) =>
  (view: EditorView): boolean => {
    view.dispatch(toggleMark(view.state, mark));
    return true;
  };

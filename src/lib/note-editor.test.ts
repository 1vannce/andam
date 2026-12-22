import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, test } from "vitest";
import { continueList, drawMarks, noteLanguage } from "./note-editor";

// What a note looks like with the cursor at `cursor`, or with no cursor in it. A tick box
// is ☐ or ☑, and a quote's line starts with ▌.
function looks(doc: string, cursor?: number) {
  const state = EditorState.create({
    doc,
    selection: EditorSelection.single(cursor ?? 0),
    extensions: noteLanguage,
  });
  let shown = "";
  let at = 0;
  const marks = drawMarks(state, [{ from: 0, to: doc.length }], cursor !== undefined);
  for (const piece = marks.iter(); piece.value; piece.next()) {
    const { widget, class: name } = piece.value.spec;
    if (name && !name.startsWith("border")) continue; // a link's words
    shown += doc.slice(at, piece.from);
    at = Math.max(at, piece.to);
    if (name) shown += "▌";
    else if (widget) shown += "checked" in widget ? (widget.checked ? "☑" : "☐") : "•";
  }
  return shown + doc.slice(at);
}

describe("a note with no cursor in it", () => {
  test.each([
    ["# Cells", "Cells"],
    ["### Cells ###", "Cells ###"],
    ["a **bold**, *slanted* and ~~old~~ `code`", "a bold, slanted and old code"],
    ["- one\n- two", "• one\n• two"],
    ["1. one\n2. two", "1. one\n2. two"],
    ["- [ ] one\n- [x] two", "☐ one\n☑ two"],
    ["- [ ] one\n- [X] two", "☐ one\n☑ two"],
    // The amount of X, so a tap must not change it.
    ["- [X] = 0.1 M\n- [X] at equilibrium", "• [X] = 0.1 M\n• [X] at equilibrium"],
    // No words after the box yet.
    ["- [x]\n- [ ]\n- [ ] one", "☑\n☐\n☐ one"],
    ["- [x]\n  more\n- [X]", "• [x]\n  more\n☑"],
    ["- [X]\n- [Y]", "• [X]\n• [Y]"],
    ["- [ ] → one\n- [x] → two", "☐ → one\n☑ → two"],
    ["> said\n> twice", "▌said\n▌twice"],
    ["see [this page](https://example.com) now", "see this page now"],
    // Read as saved work reads them: src/lib/document.ts.
    ["2*3*4 and ~5 cm~", "2*3*4 and ~5 cm~"],
    ["*F*(2, 27) and *gene*s", "F(2, 27) and genes"],
    ["***F*(2, 27) = 4.2**", "F(2, 27) = 4.2"],
    ["$a*b*c$ and $x_1 + x_2$", "$a*b*c$ and $x_1 + x_2$"],
    ["$$\na*b*c\n$$", "$$\na*b*c\n$$"],
    ["$5 to $10, **bold**", "$5 to $10, bold"],
    ["[BLANK: mass] and [x]", "[BLANK: mass] and [x]"],
    ["```\n# **code**\n```", "```\n# **code**\n```"],
    // A tick box in a later paragraph of the item.
    ["- one\n\n  [ ] later", "• one\n\n  ☐ later"],
    ["-\n  [ ] x", "•\n  ☐ x"],
    ["- a\n  - b\n\n  [x] c", "• a\n  • b\n\n  ☑ c"],
    ["see [two\nlines](https://example.com)", "see two\nlines"],
    // A link with no words, or no address, still shows what was typed.
    ["[](https://example.com)", "[](https://example.com)"],
    ["[words]()", "[words]()"],
    ["Title\n===", "Title\n==="],
  ])("%s", (typed, expected) => {
    expect(looks(typed)).toBe(expected);
  });
});

test("the marks at the cursor show as typed", () => {
  const doc = "# Cells\na **bold** word\n- [ ] one";
  expect(looks(doc, 3)).toBe("# Cells\na bold word\n☐ one");
  expect(looks(doc, doc.indexOf("bold"))).toBe("Cells\na **bold** word\n☐ one");
  // Past the marks: only text at the cursor.
  expect(looks(doc, doc.length)).toBe("Cells\na bold word\n☐ one");
  expect(looks(doc, doc.indexOf("[ ]"))).toBe("Cells\na bold word\n- [ ] one");
});

test.each([
  ["- one", "- one\n- "],
  ["- [x] one", "- [x] one\n- [ ] "],
  ["1. one", "1. one\n2. "],
  ["> one", "> one\n> "],
  ["- one\nmore", "- one\nmore\n"],
  // An empty item ends the list, and the inner one goes back to the outer.
  ["- one\n  - two\n  - ", "- one\n  - two\n- "],
  ["- one\n- ", "- one\n\n"],
  ["- [ ] one\n- [ ] ", "- [ ] one\n\n"],
])("Enter after %j", (doc, expected) => {
  let state = EditorState.create({
    doc,
    selection: EditorSelection.single(doc.length),
    extensions: noteLanguage,
  });
  expect(continueList({ state, dispatch: (change) => (state = change.state) })).toBe(true);
  expect(state.doc.toString()).toBe(expected);
});

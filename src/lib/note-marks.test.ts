import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, test } from "vitest";
import { noteLanguage } from "./note-editor";
import { emptyMarks, takeOutEmpty, textOf, toggleMark, type NoteMark } from "./note-marks";

// `|` is the cursor, or two of them the ends of the selection.
function press(mark: NoteMark, typed: string) {
  const [before, ...rest] = typed.split("|");
  const doc = before + rest.join("");
  const from = before.length;
  const to = rest.length > 1 ? from + rest[0].length : from;
  const state = EditorState.create({
    doc,
    selection: EditorSelection.single(from, to),
    extensions: noteLanguage,
  });
  const next = state.update(toggleMark(state, mark)).state;
  const text = next.doc.toString();
  const { from: a, to: b } = next.selection.main;
  return a === b
    ? `${text.slice(0, a)}|${text.slice(a)}`
    : `${text.slice(0, a)}|${text.slice(a, b)}|${text.slice(b)}`;
}

describe("bold, italic and formula", () => {
  test.each<[NoteMark, string, string]>([
    ["bold", "a |cell| wall", "a **|cell|** wall"],
    ["bold", "a **|cell|** wall", "a |cell| wall"],
    ["bold", "a |**cell**| wall", "a |cell| wall"],
    ["italic", "a |cell| wall", "a *|cell|* wall"],
    ["italic", "a **|cell|** wall", "a ***|cell|*** wall"],
    ["bold", "a ***|cell|*** wall", "a *|cell|* wall"],
    ["math", "so |x^2| here", "so $|x^2|$ here"],
    ["math", "so $|x^2|$ here", "so |x^2| here"],
    // The word at the cursor.
    ["bold", "a ce|ll wall", "a **ce|ll** wall"],
    ["bold", "a cell| wall", "a **cell|** wall"],
    ["bold", "a |cell wall", "a **|cell** wall"],
    ["bold", "**two wo|rds**", "two wo|rds"],
    // Nothing at the cursor: empty marks, and a second tap takes them out.
    ["bold", "a |", "a **|**"],
    ["bold", "a **|**", "a |"],
    ["italic", "|", "*|*"],
    ["italic", "*|*", "|"],
    ["italic", "**|**", "***|***"],
    ["math", "$|$", "|"],
    // Not read as marks here, but a second tap still takes them out.
    ["italic", "2|x|", "2*|x|*"],
    ["italic", "2*|x|*", "2|x|"],
    ["math", "$|x|$2", "|x|2"],
    ["italic", "*|F|*(2, 27)", "|F|(2, 27)"],
    // Spaces stay outside, since "** a**" is not bold.
    ["bold", "a| cell |wall", "a **|cell|** wall"],
    ["bold", "|   |", "|   |"],
  ])("%s: %s", (mark, typed, expected) => {
    expect(press(mark, typed)).toBe(expected);
  });

  test("each line gets its own marks, after its list mark", () => {
    expect(press("bold", "|- one\n- [ ] two\n\n# three|").replaceAll("|", "")).toBe(
      "- **one**\n- [ ] **two**\n\n# **three**",
    );
    expect(press("bold", "|- **one**\n- **two**|").replaceAll("|", "")).toBe("- one\n- two");
    // Half bold becomes all bold.
    expect(press("bold", "|- **one**\n- two|").replaceAll("|", "")).toBe("- **one**\n- **two**");
  });

  test("marks over two lines of a paragraph come out once", () => {
    expect(press("bold", "**|one\ntwo|**")).toBe("|one\ntwo|");
  });
});

describe("the start of a line", () => {
  test.each<[NoteMark, string, string]>([
    ["heading", "Cells|", "# Cells|"],
    ["heading", "# Cells|", "## Cells|"],
    ["heading", "## Cells|", "### Cells|"],
    ["heading", "### Cells|", "Cells|"],
    ["heading", "- Cells|", "# Cells|"],
    ["list", "Cells|", "- Cells|"],
    ["list", "- Cells|", "Cells|"],
    ["list", "- [x] Cells|", "- Cells|"],
    ["list", "", "- |"],
    ["checklist", "Cells|", "- [ ] Cells|"],
    ["checklist", "- Cells|", "- [ ] Cells|"],
    ["checklist", "  - Cells|", "  - [ ] Cells|"],
    ["checklist", "- [ ] Cells|", "Cells|"],
    ["checklist", "|", "- [ ] |"],
    ["quote", "Cells|", "> Cells|"],
    ["quote", "> Cells|", "Cells|"],
    ["list", "> Cells|", "> - Cells|"],
    // Not a list mark.
    ["list", "**Cells** a|", "- **Cells** a|"],
    ["list", "-5 degrees|", "- -5 degrees|"],
  ])("%s: %s", (mark, typed, expected) => {
    expect(press(mark, typed)).toBe(expected);
  });

  test("every line of the selection changes, and blank ones do not", () => {
    expect(press("list", "|one\n\n- two\n1. three|").replaceAll("|", "")).toBe(
      "- one\n\n- two\n1. three",
    );
    expect(press("checklist", "|- one\n- [x] two|").replaceAll("|", "")).toBe(
      "- [ ] one\n- [x] two",
    );
    expect(press("quote", "|one\ntwo|").replaceAll("|", "")).toBe("> one\n> two");
  });
});

describe("link", () => {
  test.each([
    ["see |this page| now", "see [this page](|) now"],
    ["see | now", "see [|]() now"],
    ["|https://example.com|", "[|](https://example.com)"],
    ["see [this| page](https://example.com) now", "see this| page now"],
    ["see [this page](|) now", "see this page| now"],
    ["see [|]() now", "see | now"],
    ["[](https://exam|ple.com)", "https://exam|ple.com"],
  ])("%s", (typed, expected) => {
    expect(press("link", typed)).toBe(expected);
  });
});

describe("marks with nothing in them", () => {
  // Presses the buttons at the end of `text`, types `typed`, and moves the cursor to the start.
  function leave(text: string, marks: NoteMark[], typed = "") {
    let state = EditorState.create({
      doc: text,
      selection: { anchor: text.length },
      extensions: [noteLanguage, emptyMarks],
    });
    for (const mark of marks) state = state.update(toggleMark(state, mark)).state;
    if (typed) state = state.update(state.replaceSelection(typed)).state;
    // With the cursor still between them they stay, but are not kept with the text.
    expect(takeOutEmpty(state)).toBeNull();
    expect(textOf(state)).toBe(typed || !marks.length ? state.doc.toString() : text);
    state = state.update({ selection: { anchor: 0 } }).state;
    const change = takeOutEmpty(state);
    return change ? state.update(change).state.doc.toString() : state.doc.toString();
  }

  test.each<[NoteMark[]]>([[["bold"]], [["italic"]], [["math"]], [["link"]], [["bold", "italic"]]])(
    "%s come out once the cursor leaves",
    (marks) => {
      expect(leave("so ", marks)).toBe("so ");
    },
  );

  test("words typed in them stay, with their marks", () => {
    expect(leave("so ", ["bold"], "big")).toBe("so **big**");
    expect(leave("so ", ["link"], "page")).toBe("so [page]()");
  });

  test("the same signs typed by hand stay", () => {
    expect(leave("so ****", [])).toBe("so ****");
  });

  test("a second button inside words takes out only its own", () => {
    let state = EditorState.create({ extensions: [noteLanguage, emptyMarks] });
    state = state.update(toggleMark(state, "bold")).state;
    state = state.update(state.replaceSelection("big ")).state;
    state = state.update(toggleMark(state, "math")).state;
    expect(state.doc.toString()).toBe("**big $$**");
    state = state.update({ selection: { anchor: 0 } }).state;
    expect(state.update(takeOutEmpty(state)!).state.doc.toString()).toBe("**big **");
  });
});

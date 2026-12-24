import { describe, expect, test } from "vitest";
import {
  columnWidths,
  markOf,
  plainText,
  readDocument,
  type Block,
  type Run,
} from "./document";
import { fileName } from "./paper";

const runsOf = (text: string): Run[] => {
  const [block] = readDocument(text);
  if (block.type !== "paragraph") throw new Error(`got ${block.type}`);
  return block.runs;
};
const textOf = (text: string) => plainText(runsOf(text));
const tableOf = (blocks: Block[]) => {
  const table = blocks.find((block) => block.type === "table");
  if (table?.type !== "table") throw new Error("no table");
  return table;
};

test("reads headings, paragraphs, bold and italic", () => {
  expect(readDocument("## Title\n\nOne **two** *three*\nfour")).toEqual([
    { type: "heading", level: 2, runs: [{ text: "Title" }] },
    {
      type: "paragraph",
      runs: [
        { text: "One " },
        { text: "two", bold: true },
        { text: " " },
        { text: "three", italic: true },
        { text: "\nfour" },
      ],
    },
  ]);
});

test("blanks are marked, also inside bold text and next to escapes", () => {
  expect(runsOf("Name: [BLANK: your name], **[blank: date]** \\[BLANK: x\\]")).toEqual([
    { text: "Name: " },
    { text: "[BLANK: your name]", blank: true },
    { text: ", " },
    { text: "[blank: date]", bold: true, blank: true },
    { text: " " },
    { text: "[BLANK: x]", blank: true },
  ]);
});

test.each([
  ["F = 2*3*4 and a*b*c", "F = 2*3*4 and a*b*c"],
  ["~5 cm or ~6 cm~", "~5 cm or ~6 cm~"],
  ["x < 5 and y > 3", "x < 5 and y > 3"],
  ["v_0 and v_f", "v_0 and v_f"],
  ["<name> goes here", "<name> goes here"],
  ["5 &lt; 6&nbsp;m", "5 < 6\u00a0m"],
  ["[Source](https://example.com/a)", "Source (https://example.com/a)"],
  ['[a](https://e.com "the title")', "a (https://e.com, the title)"],
  ["https://example.com/a_b_c", "https://example.com/a_b_c"],
  ["\\frac{1}{2} mv^2", "\\frac{1}{2} mv^2"],
])("%j keeps its text", (input, output) => {
  expect(textOf(input)).toBe(output);
});

test("subscripts and superscripts are read from tags and kept as signs", () => {
  expect(runsOf("H<sub>2</sub>O, m<sup>2</sup>, CO₂")).toEqual([
    { text: "H" },
    { text: "2", sub: true },
    { text: "O, m" },
    { text: "2", sup: true },
    { text: ", CO₂" },
  ]);
});

test("a line of underscores is a space to write on, and --- is a divider", () => {
  expect(readDocument("________\n\n---")).toEqual([
    { type: "paragraph", runs: [{ text: "________" }] },
    { type: "rule" },
  ]);
});

test("a link definition or odd HTML is never swallowed", () => {
  const text = readDocument("[BLANK: name]: Ana\n\n<div>\nkept\n</div>")
    .map((block) => ("runs" in block ? plainText(block.runs) : ""))
    .join("\n");
  expect(text).toContain("[BLANK: name]: Ana");
  expect(text).toContain("kept");
});

describe("lists", () => {
  const labels = (text: string) => {
    const [list] = readDocument(text);
    return list.type === "list" ? list.items.map((item) => item.label) : [];
  };
  test("keep their own numbers", () => {
    expect(labels("3. a\n4. b")).toEqual(["3.", "4."]);
    expect(labels("1. a\n3. b\n7. c")).toEqual(["1.", "3.", "7."]);
    expect(labels("1. a\n1. b\n1. c")).toEqual(["1.", "2.", "3."]);
    expect(labels("- a\n- b")).toEqual(["•", "•"]);
  });
  test("keep the way the numbers were typed", () => {
    expect(labels("1) a\n2) b")).toEqual(["1)", "2)"]);
    expect(labels("007. a")).toEqual(["007."]);
  });
  test("can hold other lists and check boxes", () => {
    const [list] = readDocument("1. a\n   - b\n2. c\n");
    expect(list).toMatchObject({
      items: [{ blocks: [{ type: "paragraph" }, { type: "list" }] }, {}],
    });
    const [boxes] = readDocument("- [ ] do\n- [x] done");
    expect(boxes.type === "list" && boxes.items).toEqual([
      { label: "•", ticked: false, blocks: [{ type: "paragraph", runs: [{ text: "do" }] }] },
      { label: "•", ticked: true, blocks: [{ type: "paragraph", runs: [{ text: "done" }] }] },
    ]);
  });
  // Each item as it stands in a file.
  test.each([
    ["- [ ] do\n- [X] done\n- plain", ["☐ do", "☑ done", "• plain"]],
    ["1. [ ] do\n2. [x] done", ["1. ☐ do", "2. ☑ done"]],
    // With a line between them.
    ["- [ ] do\n\n- [x] **do**ne", ["☐ do", "☑ done"]],
    // A box that has no words yet.
    ["- [ ] \n- [x]\n- [ ] do", ["☐ ", "☑ ", "☐ do"]],
    // Not tick boxes.
    ["- [BLANK: mass]\n- [x]y\n- a [ ] b", ["• [BLANK: mass]", "• [x]y", "• a [ ] b"]],
    ["- \\[x]\n- `[x]`\n- [x]\n  more", ["• [x]", "• [x]", "• [x]\nmore"]],
    ["- [x] [ ] both", ["☑ [ ] both"]],
    ["- [x] [ ]\n- [ ] [x]", ["☑ [ ]", "☐ [x]"]],
    // The amount of a substance, in chemistry.
    ["- [X] = 0.1 M\n- [X]/[Y]\n- [x] < 5 g", ["• [X] = 0.1 M", "• [X]/[Y]", "• [x] < 5 g"]],
    ["- [X] at equilibrium: 0.2 M\n- [Y] = 1", ["• [X] at equilibrium: 0.2 M", "• [Y] = 1"]],
    ["- [X] initial = 0.5 M\n- [X] - 0.02", ["• [X] initial = 0.5 M", "• [X] - 0.02"]],
    ["1. [X] : [Y]\n2. [X]", ["1. [X] : [Y]", "2. [X]"]],
    ["- [X] = 1\n- [ ] = 2\n- [X] a", ["• [X] = 1", "• [ ] = 2", "• [X] a"]],
    ["- [X] # Rate", ["• [X] # Rate"]],
    ["- [x] → [Y]\n- [ ] + 2", ["• [x] → [Y]", "• [ ] + 2"]],
    ["- [x] → NaCl\n- [x] + Cl⁻\n- [ ] + H2O", ["• [x] → NaCl", "• [x] + Cl⁻", "• [ ] + H2O"]],
    // A task, before and after its box is ticked.
    ["- [ ] → Submit it\n- [x] → Submit it", ["☐ → Submit it", "☑ → Submit it"]],
    ["- [ ] → pass it\n- [ ] + add more", ["☐ → pass it", "☐ + add more"]],
    ["- [x] → pass it\n- [x] + add more", ["☑ → pass it", "☑ + add more"]],
    ["- [x] <b>bold</b>\n- [x] **do**", ["☑ <b>bold</b>", "☑ do"]],
  ])("%j", (text, expected) => {
    const [list] = readDocument(text);
    expect(
      list.type === "list" &&
        list.items.map((item) => {
          const [first] = item.blocks;
          return `${markOf(item)} ${first?.type === "paragraph" ? plainText(first.runs) : ""}`;
        }),
    ).toEqual(expected);
  });
});

test("tables keep empty cells, alignment and line breaks", () => {
  const table = tableOf(readDocument("| A | B |\n|---|---:|\n| 1<br>2 | |\n"));
  expect(table.header?.map(plainText)).toEqual(["A", "B"]);
  expect(table.rows.map((row) => row.map(plainText))).toEqual([["1\n2", ""]]);
  expect(table.align).toEqual(["left", "right"]);
  expect(table.borders).toBe(true);
});

test("a row with more cells than the column names keeps them all", () => {
  const table = tableOf(readDocument("| A | B |\n|:--|--:|\n| 1 | 2 | 3 | x \\| y |\n| 4 |"));
  expect(table.header?.map(plainText)).toEqual(["A", "B", "", ""]);
  expect(table.rows.map((row) => row.map(plainText))).toEqual([
    ["1", "2", "3", "x | y"],
    ["4", "", "", ""],
  ]);
  expect(table.align.slice(0, 2)).toEqual(["left", "right"]);
});

test("a table with nothing in it is left out", () => {
  expect(readDocument("| | |\n|---|---|")).toEqual([]);
  expect(readDocument("| | |\n|---|---|\n| | |")).toHaveLength(1);
});

test("a blank followed by a colon does not turn later blanks into links", () => {
  const blocks = readDocument("[BLANK: name]: Ana\n\nSigned, [BLANK: name]");
  expect(blocks.map((block) => "runs" in block && block.runs.at(-1))).toEqual([
    { text: ": Ana" },
    { text: "[BLANK: name]", blank: true },
  ]);
});

test("a code block keeps what was typed after its marks", () => {
  expect(readDocument("```js\nx\n```")).toEqual([{ type: "code", text: "x" }]);
  expect(readDocument("```[BLANK: code here]")).toEqual([
    { type: "code", text: "[BLANK: code here]\n" },
  ]);
});

describe("a formula written as code", () => {
  test("is a formula, as the ChatGPT app for Android copies it", () => {
    const copied =
      "Density uses `$ \\rho = \\frac{m}{V} $`.\n\nDensity:\n\n```latex\n$$\n\\rho = \\frac{\\text{mass}}{\\text{volume}}\n$$\n```";
    expect(readDocument(copied)).toEqual([
      {
        type: "paragraph",
        runs: [
          { text: "Density uses " },
          { text: "\\rho = \\frac{m}{V}", math: "inline" },
          { text: "." },
        ],
      },
      { type: "paragraph", runs: [{ text: "Density:" }] },
      {
        type: "paragraph",
        runs: [{ text: "\\rho = \\frac{\\text{mass}}{\\text{volume}}", math: "display" }],
      },
    ]);
  });

  test.each([
    ["two in one block", "```\n$$a$$\n$$b$$\n```", ["a", "b"]],
    ["one $ in a block", "```latex\n$a = b$\n```", ["a = b"]],
    ["Windows line ends", "```latex\r\n$$\r\na\r\n$$\r\n```\r\n", ["a"]],
    ["right under a line", "Speed:\n```latex\n$$v$$\n```", ["v"]],
  ])("%s", (_, text, expected) => {
    const runs = readDocument(text).flatMap((block) => ("runs" in block ? block.runs : []));
    expect(runs.filter(({ math }) => math).map((run) => run.text)).toEqual(expected);
  });

  test("stays in its list item and its table cell", () => {
    const [list] = readDocument("1. Speed\n\n   ```latex\n   $$\n   v\n   $$\n   ```\n2. Next");
    expect(list).toMatchObject({
      items: [{ blocks: [{}, { runs: [{ text: "v", math: "display" }] }] }, { label: "2." }],
    });
    const table = tableOf(readDocument("| A | B |\n|---|---|\n| `$ |x| $` | y |"));
    expect(table.rows[0]).toEqual([[{ text: "|x|", math: "inline" }], [{ text: "y" }]]);
  });

  test.each([
    "`echo $HOME`",
    "`$price`",
    "`$a + $b`",
    "`cost: $x$`",
    "```bash\necho $A $B\n```",
    "```latex\n\\section{One}\n$$x$$\n```",
    "```bash\n$HOME/$\n```",
    "```\n$HOME/$\n```",
    "```sql\n$$\nBEGIN RETURN 1; END\n$$\n```",
    "    $$x$$",
  ])("other code stays code: %j", (text) => {
    const [block] = readDocument(text);
    if (block.type === "paragraph") expect(block.runs).toMatchObject([{ code: true }]);
    else expect(block.type).toBe("code");
  });

  test.each([
    ["```Solution for trial 1\n$$x=2$$\n```", "Solution for trial 1\n$$x=2$$"],
    ["```latex Trial 1: mass\n$$m$$\n```", "latex Trial 1: mass\n$$m$$"],
    ["```bash\necho `$a$`", "echo `$a$`"],
    ["    echo `$a$`", "echo `$a$`"],
    ["~~~\n```latex\n$$x$$\n```\n~~~", "```latex\n$$x$$\n```"],
    ["- ```\n  ls\n  ```\n\n```\necho `$a$`\n```", "echo `$a$`"],
  ])("no words in a code block are lost: %j", (text, expected) => {
    expect(readDocument(text).at(-1)).toEqual({ type: "code", text: expected });
  });

  test("is found in a quote and after other code", () => {
    const [quote] = readDocument("> ```latex\n> $$x$$\n> ```");
    expect(quote).toMatchObject({ blocks: [{ runs: [{ text: "x", math: "display" }] }] });
    const after = readDocument("- ```bash\n  ls\n  ```\n\n```latex\n$$y$$\n```").at(-1);
    expect(after).toMatchObject({ runs: [{ text: "y", math: "display" }] });
  });

  test("the end of one code is not the start of the next", () => {
    expect(runsOf("`a` $x$ `b`")).toEqual([
      { text: "a", code: true },
      { text: " " },
      { text: "x", math: "inline" },
      { text: " " },
      { text: "b", code: true },
    ]);
  });
});

describe("the top of a lab worksheet", () => {
  const cells = (text: string, kind = "lab-worksheet") => {
    const table = tableOf(readDocument(text, kind));
    return {
      borders: table.borders,
      header: table.header,
      rows: table.rows.map((row) => row.map(plainText)),
    };
  };
  const asTable =
    "| Program: [BLANK: program] | Course: Biology |\n|---|---|\n| Name of Student: | Name of Instructor: |\n| A.Y.: | Sem: |";

  test("is a table with no borders and no heading row", () => {
    const result = {
      borders: false,
      header: null,
      rows: [
        ["Program: [BLANK: program]", "Course: Biology"],
        ["Name of Student:", "Name of Instructor:"],
        ["A.Y.:", "Sem:"],
      ],
    };
    expect(cells(asTable)).toEqual(result);
    expect(cells(`## Header\n\n${asTable}`)).toEqual(result);
  });

  test("becomes two columns when labels and values have their own cells", () => {
    expect(
      cells("| Program | BSEd | Course | Bio |\n|---|---|---|---|\n| A.Y. | 1 | Sem | 2 |").rows,
    ).toEqual([
      ["Program BSEd", "Course Bio"],
      ["A.Y. 1", "Sem 2"],
    ]);
  });

  test("becomes two columns when typed line by line, with nothing added", () => {
    expect(
      cells("**Program:** BSEd\nCourse: Bio\nName of Student: [BLANK: name]\nDate: May 1\n\nBody"),
    ).toMatchObject({
      borders: false,
      rows: [
        ["Program: BSEd", "Course: Bio"],
        ["Name of Student: [BLANK: name]", ""],
        ["", "Date: May 1"],
      ],
    });
  });

  test("leaves data tables and other templates alone", () => {
    expect(cells("| Trial | Date |\n|---|---|\n| 1 | |").borders).toBe(true);
    expect(cells(asTable, "module").borders).toBe(true);
    const [first] = readDocument("Date: May 1\n\nThe programme was long.", "lab-worksheet");
    expect(first.type).toBe("paragraph");
  });
});

test("column widths add up to the whole table", () => {
  const row = (...cells: string[]) => cells.map((text) => [{ text }]);
  const widths = columnWidths([row("No.", "x".repeat(300), "Short")]);
  expect(widths.reduce((a, b) => a + b)).toBeCloseTo(1);
  expect(widths[1]).toBeGreaterThan(widths[0]);
});

test("a narrow column still fits its longest word", () => {
  const row = (...cells: string[]) => cells.map((text) => [{ text }]);
  const long = "It eats other living things, which is how energy reaches it. ".repeat(4);
  const [, word] = columnWidths([row("Item", "Post-test", long), row("1", "A", long)]);
  // Of about 72 letters across the page.
  expect(word * 72).toBeGreaterThan("Post-test".length * 1.25);
});

test.each([
  ["Activity 4: Osmosis / Diffusion?", "Activity 4 Osmosis Diffusion.docx"],
  ["Niño's work...", "Niño's work.docx"],
  ["???", "Saved work.docx"],
  ["x".repeat(300), `${"x".repeat(100)}.docx`],
])("the file name for %j is safe", (title, name) => {
  expect(fileName(title, "docx")).toBe(name);
});

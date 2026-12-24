import { Marked, type Token, type Tokens } from "marked";

// Saved work is text with common Markdown. This reads it into plain blocks, which the
// page, the Word file and the PDF all draw. It only decides layout: every word the
// user saved stays, and nothing is added.

export type Run = {
  // "\n" is a line break inside the paragraph.
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  code?: boolean;
  sub?: boolean;
  sup?: boolean;
  // A [BLANK: ...] mark that the user still has to fill.
  blank?: boolean;
  // A formula: `text` is its LaTeX, as typed between $ signs ("inline") or $$ signs
  // ("display", on a line of its own). src/lib/formulas.ts draws it.
  math?: "inline" | "display";
};
export type Align = "left" | "center" | "right";
// `ticked` is set when the item starts with "[ ]" or "[x]": a tick box, empty or not. It
// takes the place of a "•", and comes after a number.
export type ListItem = { label: string; ticked?: boolean; blocks: Block[] };
export type Block =
  | { type: "heading"; level: number; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "list"; ordered: boolean; items: ListItem[] }
  | {
      type: "table";
      header: Run[][] | null;
      rows: Run[][][];
      align: Align[];
      borders: boolean;
    }
  | { type: "quote"; blocks: Block[] }
  | { type: "code"; text: string }
  | { type: "rule" }
  // One of the user's own photos, placed by src/lib/photos.ts, never read from the text.
  | { type: "photo"; fileId: string; caption: Run[] };

// "$$...$$" or "$...$". A single $ opens only before a non-space, and closes only after
// one and before a non-digit, so "$5 to $10" stays money. "\$" is a plain $. The note
// editor (src/lib/note-editor.ts) finds them the same way.
export const DISPLAY_MATH = /^\$\$((?:\\[\s\S]|[^$\\])+?)\$\$/;
export const INLINE_MATH = /^\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/;

type Formula = { tex: string; display: boolean };

// The prompt asks for each formula as code, since the ChatGPT app for Android loses parts of
// one that is not. So code that is only a formula in its $ signs is read as that formula, and
// all other code stays code.
export function mathInLine(code: string): Formula | undefined {
  const [, signs, tex] = /^\s*(\$\$?)((?:\\[\s\S]|[^$\\])+)\1\s*$/.exec(code) ?? [];
  return tex?.trim() ? { tex: tex.trim(), display: signs === "$$" } : undefined;
}

// A code block may hold a few. `lang` is what was typed after its ```. With no "latex" there,
// only $$ signs count. SQL and shell code use $ signs too, so with their name it stays code.
const BLOCK_MATH = /(\$\$?)((?:\\[\s\S]|[^$\\])+)\1/g;
export function mathInBlock(code: string, lang = ""): Formula[] {
  if (!/^(?:latex|tex|math)?$/i.test(lang.trim())) return [];
  if (code.replace(BLOCK_MATH, "").trim()) return [];
  const found = [...code.matchAll(BLOCK_MATH)];
  const isMath = found.every(([, signs, tex]) => tex.trim() && (lang.trim() || signs === "$$"));
  return isMath ? found.map(([, , tex]) => ({ tex: tex.trim(), display: true })) : [];
}

type MathToken = Tokens.Generic & Formula;

// The first kind is a formula as code, which may have spaces next to its $ signs.
const MATH_SPAN =
  /`\$(?:\\.|[^$\\`\n])+\$`|\$\$(?:\\.|[^$\\])+?\$\$|\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$(?!\d)/g;

// In a table row, a | inside a formula, as in $P(A|B)$, is not the end of a cell.
// Markdown splits cells first, so it would cut the formula and drop the cells after
// it. Each one is marked as \|, which Markdown turns back into | inside the cell.
export function withTablePipesInMath(text: string) {
  if (!text.includes("$") || !text.includes("|")) return text;
  return text
    .split("\n")
    .map((line) => {
      const row = line.trim();
      const outside = row.replace(MATH_SPAN, "");
      const isRow = outside.includes("|") && (row.startsWith("|") || row.endsWith("|"));
      if (!isRow) return line;
      return line.replace(MATH_SPAN, (math) => math.replace(/(?<!\\)\|/g, "\\|"));
    })
    .join("\n");
}

const markdown = new Marked({
  gfm: true,
  extensions: [
    {
      // A formula on lines of its own. Read first, so nothing in it is read as Markdown.
      name: "math",
      level: "block",
      start: (src) => /^ {0,3}\$\$/m.exec(src)?.index,
      tokenizer(src) {
        const found = /^ {0,3}\$\$((?:\\[\s\S]|[^$\\])+?)\$\$ *(?:\n|$)/.exec(src);
        if (!found?.[1].trim()) return undefined;
        return {
          type: "math",
          raw: found[0],
          tex: found[1].trim(),
          display: true,
        };
      },
    },
    {
      name: "math",
      level: "inline",
      start: (src) => (src.indexOf("$") >= 0 ? src.indexOf("$") : undefined),
      tokenizer(src) {
        const found = DISPLAY_MATH.exec(src) ?? INLINE_MATH.exec(src);
        if (!found?.[1].trim()) return undefined;
        return {
          type: "math",
          raw: found[0],
          tex: found[1].trim(),
          display: src.startsWith("$$"),
        };
      },
    },
  ],
  // A new line in the text stays a new line.
  breaks: true,
  tokenizer: {
    // "2*3*4" is a product, not a slanted 3. `false` means: use the normal rule.
    emStrong(src, _masked, prevChar = "") {
      const inProduct = /[\p{L}\p{N})\]]$/u.test(prevChar) && /^\*[\p{L}\p{N}(]/u.test(src);
      return inProduct ? undefined : false;
    },
    // "~5 cm" means about 5 cm. Only "~~" crosses text out.
    del(src) {
      return src.startsWith("~~") ? false : undefined;
    },
    // "[BLANK: name]: Ana" is text. As a link address, it would turn every later
    // "[BLANK: name]" into a link and take its brackets away.
    def() {
      return undefined;
    },
  },
});

// Some AI chats put the whole answer in one code block.
export const withoutWrapper = (text: string) =>
  text.replace(/^```+(?:markdown|md)[ \t]*\n([\s\S]*)\n```+[ \t]*$/im, "$1");

export function readDocument(text: string, templateKind?: string): Block[] {
  const blocks = readBlocks(markdown.lexer(withTablePipesInMath(text)));
  return templateKind === "lab-worksheet" ? withWorksheetHeader(blocks) : blocks;
}

function readBlocks(tokens: Token[]): Block[] {
  return tokens.flatMap((token) => readBlock(token as Tokens.Generic));
}

function readBlock(token: Tokens.Generic): Block[] {
  switch (token.type) {
    case "space":
      return [];
    case "heading":
      return [{ type: "heading", level: token.depth, runs: readRuns(token.tokens!) }];
    case "list":
      return [readList(token as Tokens.List)];
    case "table":
      return readTable(token as Tokens.Table);
    case "blockquote":
      return [{ type: "quote", blocks: readBlocks(token.tokens!) }];
    case "code": {
      // Code that is only indented has no ``` marks, so it was not written as the prompt asks.
      const formulas =
        token.codeBlockStyle === "indented" ? [] : mathInBlock(token.text, token.lang);
      if (formulas.length > 0) {
        return formulas.map((formula) => ({ type: "paragraph", runs: [mathRun(formula)] }));
      }
      // The word after ``` names a language. Anything more is something the user typed.
      const isLanguage = /^[\w+#-]*$/.test(token.lang ?? "");
      return [
        { type: "code", text: isLanguage ? token.text : `${token.lang}\n${token.text}` },
      ];
    }
    case "hr":
      // A line of underscores is a space to write on, not a divider.
      return /_{4,}/.test(token.raw)
        ? [{ type: "paragraph", runs: [{ text: token.raw.trim() }] }]
        : [{ type: "rule" }];
    case "math":
      return [{ type: "paragraph", runs: [mathRun(token as MathToken)] }];
    case "paragraph":
    case "text":
      return [
        { type: "paragraph", runs: readRuns(token.tokens ?? [token as Token]) },
      ];
    default:
      // HTML and anything new: keep what was typed.
      return [
        {
          type: "paragraph",
          runs: readLine(token.raw.trim()),
        },
      ];
  }
}

const BOX = /^\s*\[([ xX])\](?=\s|$)(.*)/;
// The sign of a sum right after "[X]".
const SUM = /^\s*(?:[=+/×·≈≤≥→^]|[<>](?=[\s\d=]))/;
// The same after "[x]" and "[ ]", but "+" or "→" and a word is a task: "[ ] → pass it".
// A formula such as "NaCl" or "Cl" is not a word.
// One rule for both, or a tap on the box would take the box away.
const SMALL_SUM = /^\s*(?:[=/×·≈≤≥^]|[+→](?!\s*\p{Lu}?\p{Ll}{2})|[<>](?=[\s\d=]))/u;

// Whether a list item starts with a tick box. In chemistry, "[X]" is the amount of X, so a
// capital one is a tick only in a list that also has a "[ ]" or "[x]". `typed` is the item
// after its "-" or number, and `list` gives all items of its list the same way. The note
// editor uses this too, so a note looks the same before and after it is saved.
export function isTickBox(typed: string, list: () => string[]): boolean {
  const isBox = (item: string, marks: string) => {
    const [, mark, after] = BOX.exec(item) ?? [];
    if (mark === undefined || !marks.includes(mark)) return false;
    return !(mark === "X" ? SUM : SMALL_SUM).test(after);
  };
  return isBox(typed, " x") || (isBox(typed, "X") && list().some((item) => isBox(item, " x")));
}

function readList(list: Tokens.List): Block {
  // The number and the mark after it, as in "3." or "3)".
  const typed = list.items.map((item) => /^\s*(\d+)([.)])/.exec(item.raw) ?? []);
  // Many people number every item "1." and let the app count.
  const allSame = typed.every(([, number]) => number === typed[0][1]);
  const texts = list.items.map(({ raw }) => raw.replace(/^\s*(?:[-*+]|\d+[.)])/, ""));
  return {
    type: "list",
    ordered: list.ordered,
    items: list.items.map((item, i) => {
      const [, number, mark] = typed[i];
      const label = `${allSame && i > 0 ? Number(number) + i : number}${mark}`;
      const blocks = readBlocks(item.tokens.filter((t) => t.type !== "checkbox"));
      const isBox = isTickBox(texts[i], () => texts);
      let ticked = item.task && isBox ? item.checked : undefined;
      const [first] = blocks;
      if (item.task && !isBox) {
        // "[X] = 0.1 M" is the amount of X. It stays as typed.
        const mark = /\[[ xX]\]/.exec(item.raw)![0];
        if (first?.type === "paragraph") first.runs.unshift({ text: `${mark} ` });
        else blocks.unshift({ type: "paragraph", runs: [{ text: mark }] });
      } else if (isBox && !item.task && first?.type === "paragraph") {
        // A box with no words after it yet, which Markdown does not call a task.
        const alone = /^\[[ xX]\]/.exec(item.text)?.[0];
        if (alone && plainText(first.runs).trim() === alone) {
          ticked = alone !== "[ ]";
          first.runs = [];
        }
      }
      return {
        label: list.ordered ? label : "•",
        ...(ticked !== undefined && { ticked }),
        blocks,
      };
    }),
  };
}

// What stands in front of a list item in a file, as text: "•", "1.", "☐" or "1. ☑".
export const markOf = ({ label, ticked }: ListItem): string => {
  if (ticked === undefined) return label;
  const box = ticked ? "☑" : "☐";
  return label === "•" ? box : `${label} ${box}`;
};

// The cells of one line of a table. "\|" is a line inside a cell, not the end of it.
const countCells = (line: string) =>
  line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).length;

// Markdown drops the cells that go past the last column name. Here, the names and the
// line under them get more empty cells first, so every cell is kept.
function withAllCells(table: Tokens.Table): Tokens.Table {
  const [names, line, ...rows] = table.raw.trimEnd().split("\n");
  const extra = Math.max(0, ...rows.map(countCells)) - table.header.length;
  if (extra <= 0) return table;
  const widen = (text: string, cell: string) =>
    `${text.trimEnd().replace(/(?<!\\)\|$/, "")}|${cell.repeat(extra)}`;
  const wider = [widen(names, " |"), widen(line, "---|"), ...rows].join("\n");
  const [token] = markdown.lexer(wider);
  return token.type === "table" ? (token as Tokens.Table) : table;
}

function readTable(original: Tokens.Table): Block[] {
  const table = withAllCells(original);
  const names = table.header.map((cell) => readRuns(cell.tokens));
  const header = names.some((runs) => plainText(runs).trim()) ? names : null;
  const rows = table.rows.map((row) => row.map((cell) => readRuns(cell.tokens)));
  // Word cannot open a file that has a table with no rows.
  if (!header && rows.length === 0) return [];
  const align = table.align.map((align) => align ?? "left");
  return [{ type: "table", header, rows, align, borders: true }];
}

// One line of saved text, such as a flashcard's side, read as it would be in a paragraph:
// formulas, bold and blanks, and no lists or headings. The instance's own settings are
// passed, since the bare lexer has no formulas.
export const readLine = (text: string): Run[] =>
  readRuns(markdown.Lexer.lexInline(text, markdown.defaults));

type Style = Omit<Run, "text" | "blank">;

function readRuns(tokens: Token[]): Run[] {
  const runs: Run[] = [];
  collectRuns(tokens, {}, runs);
  return markBlanks(joinRuns(runs));
}

function collectRuns(tokens: Token[], outer: Style, runs: Run[]) {
  // <sub> and <sup> come as separate tokens around the text.
  let style = outer;
  const add = (text: string) => runs.push({ ...style, text });

  for (const token of tokens as Tokens.Generic[]) {
    switch (token.type) {
      case "strong":
        collectRuns(token.tokens!, { ...style, bold: true }, runs);
        break;
      case "em":
        collectRuns(token.tokens!, { ...style, italic: true }, runs);
        break;
      case "del":
        collectRuns(token.tokens!, { ...style, strike: true }, runs);
        break;
      case "codespan": {
        const formula = mathInLine(token.text);
        runs.push(formula ? mathRun(formula) : { ...style, code: true, text: token.text });
        break;
      }
      case "math":
        runs.push(mathRun(token as MathToken));
        break;
      case "br":
        add("\n");
        break;
      case "checkbox":
        // Kept in the list item, by readList.
        break;
      case "escape":
        add(token.text);
        break;
      case "text":
        if (token.tokens) collectRuns(token.tokens, style, runs);
        else add(decode(token.text));
        break;
      case "link":
      case "image": {
        if (token.tokens?.length) collectRuns(token.tokens, style, runs);
        else add(token.text);
        // Paper has no links, so the address is printed when the text is not it.
        const address = !token.autolink && token.text !== token.href && token.href;
        const extra = [address, token.title && decode(token.title)].filter(Boolean);
        if (extra.length > 0) add(` (${extra.join(", ")})`);
        break;
      }
      case "html": {
        const tag = token.raw.toLowerCase().replace(/\s/g, "");
        if (tag === "<sub>") style = { ...style, sub: true, sup: undefined };
        else if (tag === "<sup>") style = { ...style, sup: true, sub: undefined };
        else if (tag === "</sub>" || tag === "</sup>") {
          style = { ...style, sub: outer.sub, sup: outer.sup };
        } else if (tag === "<br>" || tag === "<br/>") add("\n");
        else add(token.raw);
        break;
      }
      default:
        add(token.raw);
    }
  }
}

const ENTITIES: Record<string, string> = {
  "&nbsp;": "\u00a0",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};
const decode = (text: string) =>
  text.replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);

const mathRun = ({ tex, display }: Formula): Run => ({
  text: tex,
  math: display ? "display" : "inline",
});

// The formula as the user typed it, with its $ signs. Shown when it cannot be drawn. In
// a file it is one line, since it cannot wrap: `oneLine`.
export const typedMath = (run: Run, oneLine = false) => {
  const text = oneLine ? run.text.replace(/\s+/g, " ") : run.text;
  return run.math === "display" ? `$$${text}$$` : `$${text}$`;
};

const STYLES = ["bold", "italic", "strike", "code", "sub", "sup"] as const;

function joinRuns(runs: Run[]): Run[] {
  const joined: Run[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = joined.at(-1);
    // Each formula stays a run of its own.
    if (run.math || last?.math) joined.push({ ...run });
    else if (last && STYLES.every((style) => Boolean(last[style]) === Boolean(run[style]))) {
      last.text += run.text;
    } else if (run.text) joined.push({ ...run });
  }
  return joined;
}

const BLANK = /(\[BLANK\b[^\]]*\])/i;

const markBlanks = (runs: Run[]): Run[] =>
  runs.flatMap((run) =>
    run.math
      ? [run]
      : run.text
          .split(BLANK)
          .filter(Boolean)
          .map((text) => (BLANK.test(text) ? { ...run, text, blank: true } : { ...run, text })),
  );

export const plainText = (runs: Run[]) => runs.map((run) => run.text).join("");

// The top of a lab worksheet: two columns, no visible borders. See docs/formats.md.
const HEADER_COLUMNS = [
  ["program", "name of student", "year & section", "a.y."],
  ["course", "name of instructor", "date", "sem"],
];

const headerPlace = (text: string) => {
  const label = text.trim().toLowerCase().replace(/ and /g, " & ");
  for (const [column, names] of HEADER_COLUMNS.entries()) {
    const row = names.findIndex(
      (name) => label.startsWith(name) && !/^[a-z]/.test(label.slice(name.length)),
    );
    if (row >= 0) return { column, row };
  }
  return undefined;
};

// Fewer labels than this could be ordinary text or a data table.
const ENOUGH_LABELS = 3;

function withWorksheetHeader(blocks: Block[]): Block[] {
  // The header comes first. The AI may put a heading such as "Header" over it.
  const start = blocks[0]?.type === "heading" ? 1 : 0;
  const first = blocks[start];
  if (!first) return blocks;

  if (first.type === "table") {
    const rows = first.header ? [first.header, ...first.rows] : first.rows;
    const labels = rows.flat().filter((cell) => headerPlace(plainText(cell)));
    if (labels.length < ENOUGH_LABELS) return blocks;
    const table: Block = {
      type: "table",
      header: null,
      rows: rows.map((row) =>
        // Label, value, label, value: two columns once each pair is together.
        row.length === 4
          ? [joinCells(row[0], row[1]), joinCells(row[2], row[3])]
          : row,
      ),
      align: ["left", "left"],
      borders: false,
    };
    return blocks.toSpliced(start, 1, table);
  }

  // The same details typed one under the other.
  const lines: Run[][] = [];
  let end = start;
  for (; end < blocks.length; end++) {
    const block = blocks[end];
    const more =
      block.type === "paragraph"
        ? splitLines(block.runs)
        : block.type === "list" && !block.ordered
          ? block.items.flatMap((item) =>
              // A tick box is not a part of the header.
              item.ticked === undefined
                ? item.blocks.map((b) => (b.type === "paragraph" ? b.runs : []))
                : [[]],
            )
          : [];
    if (more.length === 0 || !more.every((line) => headerPlace(plainText(line)))) break;
    lines.push(...more);
  }
  if (lines.length < ENOUGH_LABELS) return blocks;

  const columns: Run[][][] = [[], []];
  for (const line of lines) {
    const { column, row } = headerPlace(plainText(line))!;
    // A label typed twice keeps both lines.
    const place = columns[column][row];
    columns[column][row] = place ? [...place, { text: "\n" }, ...line] : line;
  }
  const rows = [0, 1, 2, 3]
    .map((row) => [columns[0][row] ?? [], columns[1][row] ?? []])
    .filter((row) => row.some((cell) => cell.length > 0));
  const table: Block = {
    type: "table",
    header: null,
    rows,
    align: ["left", "left"],
    borders: false,
  };
  return blocks.toSpliced(start, end - start, table);
}

const joinCells = (label: Run[], value: Run[]) =>
  value.length > 0 ? [...label, { text: " " }, ...value] : label;

function splitLines(runs: Run[]): Run[][] {
  const lines: Run[][] = [[]];
  for (const run of runs) {
    for (const [i, text] of run.text.split("\n").entries()) {
      if (i > 0) lines.push([]);
      if (text) lines.at(-1)!.push({ ...run, text });
    }
  }
  return lines.filter((line) => plainText(line).trim());
}

// About how many letters fit across a page. Only the balance between columns matters.
const LINE_LETTERS = 72;

// Shares of the table's width. Each column gets room for its longest word, then the
// rest goes to the columns with more text.
export function columnWidths(rows: Run[][][], borders = true): number[] {
  const count = Math.max(...rows.map((row) => row.length));
  if (!borders) return Array(count).fill(1 / count);
  const longest = (x: number, separator: RegExp) =>
    Math.max(
      ...rows.flatMap((row) =>
        plainText(row[x] ?? []).split(separator).map((part) => part.length),
      ),
    );
  const columns = Array.from({ length: count }, (_, x) => {
    // Bold letters and the space inside a cell need more. A web address may break.
    const least = Math.min(longest(x, /\s+/), 20) * 1.3 + 2;
    return { least, wanted: Math.max(least, Math.min(longest(x, /\n/) * 1.1 + 2, 45)) };
  });
  const sum = (key: "least" | "wanted") =>
    columns.reduce((total, column) => total + column[key], 0);
  const spare = Math.max(0, Math.min(LINE_LETTERS, sum("wanted")) - sum("least"));
  const extra = sum("wanted") - sum("least") || 1;
  const widths = columns.map(
    ({ least, wanted }) => least + (spare * (wanted - least)) / extra,
  );
  const total = widths.reduce((a, b) => a + b, 0);
  return widths.map((width) => width / total);
}

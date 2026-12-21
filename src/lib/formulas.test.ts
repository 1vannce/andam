import { describe, expect, test } from "vitest";
import { plainText, readDocument, readLine, type Run } from "./document";
import { drawFormula, drawFormulas } from "./draw-formulas";
import { checkShape, formulaKey, formulaRuns, formulaSvg, measure, readTransform } from "./formulas";

const runsOf = (text: string): Run[] => {
  const [block] = readDocument(text);
  if (block.type !== "paragraph") throw new Error(`got ${block.type}`);
  return block.runs;
};
const mathIn = (text: string) =>
  formulaRuns(readDocument(text)).map(({ text, math }) => [math, text]);

describe("reading formulas", () => {
  test("$...$ is a formula in the line, and $$...$$ one on its own line", () => {
    expect(runsOf("Speed is $v = \\frac{d}{t}$, in m/s.")).toEqual([
      { text: "Speed is " },
      { text: "v = \\frac{d}{t}", math: "inline" },
      { text: ", in m/s." },
    ]);
    expect(runsOf("$$\nF = ma\n$$")).toEqual([{ text: "F = ma", math: "display" }]);
    expect(mathIn("So $$E = mc^2$$ holds.")).toEqual([["display", "E = mc^2"]]);
  });

  test("Markdown inside a formula is left alone", () => {
    expect(mathIn("$a_1 * b_2 * c$ and $x_{*}$")).toEqual([
      ["inline", "a_1 * b_2 * c"],
      ["inline", "x_{*}"],
    ]);
    const aligned = "$$\n\\begin{aligned}\nv &= 5 \\\\\nt &= 2\n\\end{aligned}\n$$";
    expect(mathIn(aligned)).toEqual([
      ["display", "\\begin{aligned}\nv &= 5 \\\\\nt &= 2\n\\end{aligned}"],
    ]);
  });

  test("money stays money", () => {
    for (const text of ["It costs $5 to $10.", "Pay \\$5 and \\$6 today.", "Only $ 5 left.", "$5"]) {
      expect(formulaRuns(readDocument(text))).toEqual([]);
    }
    expect(plainText(runsOf("Pay \\$5 and \\$6 today."))).toBe("Pay $5 and $6 today.");
  });

  test("finds formulas in tables, lists, quotes and headings", () => {
    const text = [
      "## Force $F$",
      "- Mass $m$",
      "> Rate $r$",
      "| Quantity | Value |",
      "|---|---|",
      "| $a$ | $9.8\\ \\text{m/s}^2$ |",
    ].join("\n\n");
    expect(mathIn(text).map(([, tex]) => tex)).toEqual(["F", "m", "r", "a", "9.8\\ \\text{m/s}^2"]);
  });

  test("one line, and text kept as HTML, read formulas too", () => {
    expect(readLine("Edges: $n$ and **bold**")).toEqual([
      { text: "Edges: " },
      { text: "n", math: "inline" },
      { text: " and " },
      { text: "bold", bold: true },
    ]);
    expect(mathIn("<div>Area $x^2$ here</div>")).toEqual([["inline", "x^2"]]);
  });

  test("a | inside a formula in a table does not end the cell", () => {
    const [table] = readDocument("| Event | Chance |\n|---|---|\n| $P(A|B)$ | $0.3$ |");
    if (table.type !== "table") throw new Error(`got ${table.type}`);
    expect(table.rows).toEqual([
      [[{ text: "P(A|B)", math: "inline" }], [{ text: "0.3", math: "inline" }]],
    ]);
    // Outside a table, nothing changes: \| is the double bar of a norm.
    expect(mathIn("So $|x| \\le \\|v\\|$ | here")).toEqual([["inline", "|x| \\le \\|v\\|"]]);
  });

  test("leaves no empty runs next to a formula", () => {
    expect(runsOf("$x$**").every((run) => run.text)).toBe(true);
  });

  test("keeps every character of the formula", () => {
    const tex = "\\ce{CuSO4(aq) + Zn(s) -> ZnSO4(aq) + Cu(s)}";
    expect(plainText(runsOf(`Then $${tex}$.`))).toBe(`Then ${tex}.`);
  });
});

describe("drawing formulas", () => {
  test.each([
    ["a fraction and a root", "\\frac{v^2}{r} = \\sqrt{2gh}"],
    ["a derivative (physics)", "\\dv{x}{t} + \\pdv{U}{T} + \\vb{F} + \\abs{x}"],
    ["bra-ket (physics)", "\\ket{\\psi}"],
    ["a reaction (mhchem)", "\\ce{N2 + 3H2 <=> 2NH3}"],
    ["an ion and a state (mhchem)", "\\ce{Cu^2+ + NaCl(aq)}"],
    ["a nucleus (mhchem)", "\\ce{^{235}_{92}U}"],
    ["a crossed-out unit (cancel)", "5\\ \\cancel{\\text{km}}"],
    ["aligned steps (ams)", "\\begin{aligned} a &= b \\\\ c &= d \\end{aligned}"],
    ["letters outside the font", "\\text{Niño}"],
    ["a box", "\\boxed{F = ma}"],
    ["a bar and an arrow over letters", "\\overline{AB} + \\overrightarrow{AB} + \\underline{x}"],
    ["tall bars", "\\left|\\frac{a}{b}\\right|"],
    ["a table with rules", "\\begin{array}{|c:c|} \\hline a & b \\\\ \\hline \\end{array}"],
  ])("draws %s", (_case, tex) => {
    const formula = drawFormula(tex, true);
    expect(formula).toBeDefined();
    const { width, ascent } = measure(formula!);
    expect(width).toBeGreaterThan(0);
    expect(ascent).toBeGreaterThan(0);
  });

  test.each([
    ["a link", "\\href{javascript:alert(1)}{x}"],
    ["a color", "\\color{red}{x}"],
    ["HTML", "\\style{color:red}{x}"],
    ["an unknown command", "\\notacommand"],
    ["a broken formula", "\\frac{1}{"],
    ["units the AI should not use", "\\SI{9.8}{m/s^2}"],
  ])("leaves out %s, which shows as typed", (_case, tex) => {
    expect(drawFormula(tex, false)).toBeUndefined();
  });

  test("draws a formula in a line whole, never broken into parts", () => {
    // MathJax 4 can break a formula in a line at "=", into one SVG for each part.
    const whole = measure(drawFormula("v = \\frac{d}{t} = \\frac{120\\ \\text{m}}{8\\ \\text{s}}", false)!);
    expect(whole.width).toBeGreaterThan(5 * measure(drawFormula("v", false)!).width);
  });

  test("draws each formula once, by where it sits", () => {
    const formulas = drawFormulas(readDocument("$x$ and $x$, then\n\n$$x$$\n\nand $\\color{red}{y}$"));
    expect(Object.keys(formulas).toSorted()).toEqual(
      [formulaKey({ text: "x", math: "inline" }), formulaKey({ text: "x", math: "display" })].toSorted(),
    );
  });

  test("rules and frames are outlines, as MathJax's own CSS makes them", () => {
    const framed = formulaSvg(drawFormula("\\begin{array}{|c|} \\hline a \\\\ \\hline \\end{array}", false)!);
    expect(framed).toMatch(/<rect[^>]* fill="none"[^>]* stroke-width="70"/);
    const dashed = formulaSvg(drawFormula("\\begin{array}{c:c} a & b \\end{array}", false)!);
    expect(dashed).toMatch(/<line[^>]* fill="none"[^>]* stroke-width="70"[^>]* stroke-dasharray="140"/);
  });

  test("draws a formula once, and again from memory", () => {
    const blocks = readDocument("$\\frac{1}{3}$");
    const [first] = Object.values(drawFormulas(blocks));
    const [again] = Object.values(drawFormulas(blocks));
    expect(again).toBe(first);
  });

  test("the SVG has only shapes, in the text's color", () => {
    const svg = formulaSvg(drawFormula("\\ce{H2O} + \\cancel{x} + \\text{ñ}", false)!);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+" width="[\d.]+em"/);
    expect(svg).toContain("currentColor");
    for (const tag of svg.matchAll(/<(\w+)/g)) {
      expect(["svg", "g", "path", "rect", "line", "text"]).toContain(tag[1]);
    }
    // A nested svg, for \overline, keeps only its box.
    const nested = formulaSvg(drawFormula("\\overline{AB}", false)!);
    expect(nested.match(/<svg/g)).toHaveLength(2);
    expect(nested).not.toMatch(/href|on\w+=/);
    expect(svg).not.toMatch(/href|on\w+=|style="(?!vertical-align)/);
  });
});

describe("checking shapes", () => {
  test("refuses anything but shapes", () => {
    for (const tag of ["script", "a", "foreignObject", "image", "use", "style", "animate", "set"]) {
      expect(() => checkShape(tag, {}, [])).toThrow();
    }
  });

  test("drops unknown attributes and refuses odd values", () => {
    expect(checkShape("path", { d: "M0 0L1 1Z", onclick: "alert(1)", "data-c": "78" }, [])).toEqual({
      tag: "path",
      attrs: { d: "M0 0L1 1Z" },
    });
    expect(() => checkShape("g", { transform: "rotate(45) url(x)" }, [])).toThrow();
    expect(() => checkShape("path", { d: "M0 0 javascript:" }, [])).toThrow();
    expect(() => checkShape("g", { fill: "url(#x)" }, [])).toThrow();
  });

  test("escapes the letters of a text shape", () => {
    const formula = { box: [0, -800, 1000, 1000] as [number, number, number, number], shapes: [checkShape("text", {}, [], "<b>&")] };
    expect(formulaSvg(formula)).toContain("<text>&lt;b&gt;&amp;</text>");
  });
});

test("reads SVG transforms", () => {
  expect(readTransform("translate(10,20) scale(2)")).toEqual([2, 0, 0, 2, 10, 20]);
  expect(readTransform("scale(1,-1)")).toEqual([1, 0, 0, -1, 0, 0]);
  expect(readTransform("matrix(1 0 0 1 5 6)")).toEqual([1, 0, 0, 1, 5, 6]);
  expect(readTransform()).toEqual([1, 0, 0, 1, 0, 0]);
});

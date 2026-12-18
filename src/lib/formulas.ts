import type { Block, Run } from "./document";

// Formulas in saved work, drawn once on the server by src/lib/draw-formulas.ts. The
// page, the PDF and the Word file all draw the same shapes from here, so they match.

// One shape of a formula, from MathJax's SVG. Only these kinds and these attributes are
// kept, each checked, so a formula can never carry a link or a script.
export type Shape = {
  // An "svg" inside the formula stretches and cuts a shape, as for \overline.
  tag: "svg" | "g" | "path" | "rect" | "line" | "text";
  attrs: Record<string, string>;
  children?: Shape[];
  // The letters of a "text" shape.
  text?: string;
};

export type Formula = {
  // The SVG's viewBox: x, y, width, height. 1000 is the height of the text (1 em), and
  // the baseline is at 0, so y is minus the height above it.
  box: [number, number, number, number];
  shapes: Shape[];
};

// Each formula by its key. A formula that could not be drawn is left out, and shows as
// the LaTeX the user typed.
export type Formulas = Record<string, Formula>;

export const formulaKey = (run: Run) => `${run.math}:${run.text}`;

// Every formula in these blocks.
export function formulaRuns(blocks: Block[]): Run[] {
  const runs: Run[] = [];
  const add = (list: Run[]) => {
    runs.push(...list.filter((run) => run.math));
  };
  const walk = (block: Block) => {
    switch (block.type) {
      case "heading":
      case "paragraph":
        add(block.runs);
        break;
      case "quote":
        block.blocks.forEach(walk);
        break;
      case "list":
        block.items.forEach((item) => item.blocks.forEach(walk));
        break;
      case "table":
        for (const row of [block.header ?? [], ...block.rows]) row.forEach((cell) => add(cell));
        break;
      case "photo":
        add(block.caption);
    }
  };
  blocks.forEach(walk);
  return runs;
}

// Sizes in em: the width, the height above the baseline and the depth below it.
export function measure({ box: [, y, width, height] }: Formula) {
  return {
    width: width / 1000,
    ascent: -y / 1000,
    descent: (y + height) / 1000,
  };
}

// What may appear in an attribute's value.
const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?(?:px)?$/i;
const VALUES: Record<string, RegExp> = {
  d: /^[MLHVCSQTAZmlhvcsqtaz\d\s.,eE-]*$/,
  transform: /^(?:\s*(?:translate|scale|matrix)\([\d\s.,eE-]+\))*\s*$/,
  x: NUMBER,
  y: NUMBER,
  x1: NUMBER,
  y1: NUMBER,
  x2: NUMBER,
  y2: NUMBER,
  width: NUMBER,
  height: NUMBER,
  "stroke-width": NUMBER,
  "font-size": NUMBER,
  "font-family": /^[\w\s,-]+$/,
  "font-style": /^(?:normal|italic)$/,
  "font-weight": /^(?:normal|bold)$/,
  fill: /^(?:none|currentColor)$/,
  stroke: /^(?:none|currentColor)$/,
  "stroke-dasharray": /^[\d.,\s]+$/,
  "stroke-linecap": /^(?:butt|round|square)$/,
  viewBox: /^-?[\d.]+(?:[\s,]+-?[\d.]+){3}$/,
  preserveAspectRatio: /^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?: meet| slice)?)$/,
};
const TAGS = new Set<string>(["svg", "g", "path", "rect", "line", "text"]);

// Keeps a shape if it is one of the kinds above, with only the attributes above. Any
// other kind means the formula is not drawn at all, rather than drawn wrong.
export function checkShape(
  tag: string,
  attrs: Record<string, string>,
  children: Shape[],
  text?: string,
): Shape {
  if (!TAGS.has(tag)) throw new Error(`A formula has a <${tag}>.`);
  const kept: Record<string, string> = {};
  for (const [name, value] of Object.entries(attrs)) {
    const allowed = VALUES[name];
    // Others, such as data-c, only name what MathJax drew.
    if (!allowed) continue;
    if (!allowed.test(value)) throw new Error(`A formula has ${name}="${value}".`);
    kept[name] = value;
  }
  return {
    tag: tag as Shape["tag"],
    attrs: kept,
    ...(children.length > 0 && { children }),
    ...(tag === "text" && { text: text ?? "" }),
  };
}

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function shapeSvg({ tag, attrs, children, text }: Shape): string {
  const list = Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join("");
  const inside = text !== undefined ? escape(text) : (children ?? []).map(shapeSvg).join("");
  return `<${tag}${list}>${inside}</${tag}>`;
}

// The formula as an SVG image. On the page it is sized in em and takes the text's color.
// For a file, give its size in pixels and a color.
export function formulaSvg(formula: Formula, size?: { em: number; color: string }) {
  const [x, y, width, height] = formula.box;
  const { descent } = measure(formula);
  const sized = size
    ? `width="${(width / 1000) * size.em}" height="${(height / 1000) * size.em}"`
    : `width="${width / 1000}em" height="${height / 1000}em" style="vertical-align:${-descent}em"`;
  const color = size ? ` color="${escape(size.color)}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" ${sized}${color} aria-hidden="true">${formula.shapes.map(shapeSvg).join("")}</svg>`;
}

// A 2D transform [a, b, c, d, e, f], as in SVG and PDF: x' = a x + c y + e.
export type Matrix = [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

// An SVG transform attribute, such as "translate(10,0) scale(0.707)".
export function readTransform(value = ""): Matrix {
  let matrix = IDENTITY;
  for (const [, name, list] of value.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = list
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    const next: Matrix =
      name === "translate"
        ? [1, 0, 0, 1, n[0] ?? 0, n[1] ?? 0]
        : name === "scale"
          ? [n[0] ?? 1, 0, 0, n[1] ?? n[0] ?? 1, 0, 0]
          : name === "matrix" && n.length === 6
            ? (n as Matrix)
            : IDENTITY;
    matrix = multiply(matrix, next);
  }
  return matrix;
}

// A number attribute, without "px".
export const numberOf = (value: string | undefined, fallback = 0) =>
  value === undefined ? fallback : parseFloat(value) || fallback;

import "server-only";
import { liteAdaptor, type LiteAdaptor } from "@mathjax/src/js/adaptors/liteAdaptor.js";
import type { LiteElement } from "@mathjax/src/js/adaptors/lite/Element.js";
import { RegisterHTMLHandler } from "@mathjax/src/js/handlers/html.js";
import "@mathjax/src/js/input/tex/ams/AmsConfiguration.js";
import "@mathjax/src/js/input/tex/base/BaseConfiguration.js";
import "@mathjax/src/js/input/tex/cancel/CancelConfiguration.js";
import "@mathjax/src/js/input/tex/mhchem/MhchemConfiguration.js";
import "@mathjax/src/js/input/tex/physics/PhysicsConfiguration.js";
import { TeX } from "@mathjax/src/js/input/tex.js";
import { mathjax } from "@mathjax/src/js/mathjax.js";
import { SVG } from "@mathjax/src/js/output/svg.js";
import { MathJaxMhchemFontExtension } from "@mathjax/mathjax-mhchem-font-extension/js/svg.js";
import { MathJaxTexFont } from "@mathjax/mathjax-tex-font/js/svg.js";
import type { Block } from "./document";
import {
  checkShape,
  formulaKey,
  formulaRuns,
  type Formula,
  type Formulas,
  type Shape,
} from "./formulas";

// Draws the formulas in saved work with MathJax, on the server. The TeX font is one file,
// so nothing loads while drawing. Only these packages: no links (\href), no colors and no
// HTML. A formula that MathJax cannot read is left out and shows as typed.

// Longer than any real formula. Keeps one paste from tying up the server.
const MAX_LENGTH = 4000;

let made: {
  adaptor: LiteAdaptor;
  convert: (tex: string, display: boolean) => LiteElement;
};

function mathJax() {
  if (made) return made;
  MathJaxTexFont.addExtension(MathJaxMhchemFontExtension);
  const adaptor = liteAdaptor();
  RegisterHTMLHandler(adaptor);
  const document = mathjax.document("", {
    InputJax: new TeX({
      packages: ["base", "ams", "physics", "mhchem", "cancel"],
    }),
    // Each shape is drawn in full, so one formula needs nothing from another. One SVG for
    // each formula: the page, the PDF and Word place it as one piece.
    OutputJax: new SVG({ fontData: MathJaxTexFont, fontCache: "none", linebreaks: { inline: false } }),
  });
  made = {
    adaptor,
    convert: (tex, display) => document.convert(tex, { display }) as LiteElement,
  };
  return made;
}

export function drawFormulas(blocks: Block[]): Formulas {
  const formulas: Formulas = {};
  for (const run of formulaRuns(blocks)) {
    const key = formulaKey(run);
    if (key in formulas || run.text.length > MAX_LENGTH) continue;
    const formula = drawFormula(run.text, run.math === "display");
    if (formula) formulas[key] = formula;
  }
  return formulas;
}

export function drawFormula(tex: string, display: boolean): Formula | undefined {
  const { adaptor, convert } = mathJax();
  try {
    const svgs = adaptor.tags(convert(tex, display), "svg");
    // More than one would be a formula broken into lines, and only part of it drawn.
    if (svgs.length !== 1) return undefined;
    const svg = svgs[0];
    const box: number[] = String(adaptor.getAttribute(svg, "viewBox") ?? "")
      .split(/\s+/)
      .map(Number);
    if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) return undefined;
    const shapes = adaptor.childNodes(svg).map((node) => readShape(adaptor, node as LiteElement));
    return { box: box as Formula["box"], shapes };
  } catch {
    // A TeX error, or a shape that is not allowed.
    return undefined;
  }
}

function readShape(adaptor: LiteAdaptor, node: LiteElement): Shape {
  const tag = adaptor.kind(node);
  if (adaptor.getAttribute(node, "data-mjx-error") !== undefined) {
    throw new Error("MathJax could not read the formula.");
  }
  const attrs = Object.fromEntries(
    adaptor.allAttributes(node).map(({ name, value }) => [name, value]),
  );
  const elements = adaptor
    .childNodes(node)
    .filter((child) => adaptor.kind(child) !== "#text") as LiteElement[];
  return checkShape(
    tag,
    attrs,
    elements.map((child) => readShape(adaptor, child)),
    tag === "text" ? adaptor.textContent(node) : undefined,
  );
}

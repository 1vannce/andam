// Reads flashcards from the Markdown table the Flashcards format asks for: a header
// row, its line of dashes, then one row a card. The header is skipped by its place,
// so it can be in any language. With more than two columns, such as a "#" column,
// the last two are the front and the back. Anything that is not a table is left out.
// A | inside a formula, as in $P(A|B)$, is not a new cell. A card that says the same as one
// before it, but for capitals, spaces or a last . or ?, is shown once. The saved text keeps it.
import { withMathOutOfCode, withTablePipesInMath } from "@/lib/document";

export type Card = { front: string; back: string };

const cellsOf = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, "|").trim());

const isRow = (line: string) => line.trim().startsWith("|");
const isDivider = (line: string) =>
  isRow(line) && cellsOf(line).every((cell) => /^:?-+:?$/.test(cell));

const plain = (side: string) =>
  side.toLowerCase().replace(/\s+/g, " ").replace(/ ?[.?]+$/, "");

export function readCards(text: string): Card[] {
  const lines = withTablePipesInMath(withMathOutOfCode(text)).split(/\r?\n/);
  const cards: Card[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    // A table starts at a line of dashes under a header row.
    if (!isDivider(lines[i]) || !isRow(lines[i - 1])) continue;
    for (i += 1; i < lines.length && isRow(lines[i]); i++) {
      const cells = cellsOf(lines[i]);
      if (cells.length < 2) continue;
      const [front, back] = cells.slice(-2);
      if (!front || !back) continue;
      const card = JSON.stringify([plain(front), plain(back)]);
      if (seen.has(card)) continue;
      seen.add(card);
      cards.push({ front, back });
    }
  }
  return cards;
}

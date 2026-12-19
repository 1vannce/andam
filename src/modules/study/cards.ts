// Reads flashcards from the Markdown table the Flashcards format asks for:
// | Front | Back |, one row a card. Anything else in the text is left out.
export type Card = { front: string; back: string };

export function readCards(text: string): Card[] {
  const cards: Card[] = [];
  for (const line of text.split(/\r?\n/)) {
    const row = line.trim();
    if (!row.startsWith("|")) continue;
    const cells = row
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.replace(/\\\|/g, "|").trim());
    if (cells.length < 2) continue;
    const [front, back] = cells;
    // The line under the header, such as |---|:---:|.
    if (/^:?-{2,}:?$/.test(front) && /^:?-{2,}:?$/.test(back)) continue;
    if (front.toLowerCase() === "front" && back.toLowerCase() === "back") continue;
    if (!front || !back) continue;
    cards.push({ front, back });
  }
  return cards;
}

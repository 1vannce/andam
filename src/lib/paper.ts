// Apart from ./document, so a page can offer a download without loading the reader.

export const PAPERS = { a4: "A4", short: "Short (8.5 x 11 in)" } as const;
export type Paper = keyof typeof PAPERS;

// PDF measures in points: 72 to an inch.
export const PAPER_SIZES: Record<Paper, [width: number, height: number]> = {
  a4: [595.28, 841.89],
  short: [612, 792],
};

// "Activity 4: Osmosis" becomes "Activity 4 Osmosis.docx". Windows refuses some characters.
export const fileName = (title: string, extension: string) =>
  `${
    title
      .replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\.+$/, "")
      .slice(0, 100)
      .trim() || "Saved work"
  }.${extension}`;

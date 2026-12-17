// Apart from ./document, so a page can offer a download without loading the reader.

export const PAPERS = { a4: "A4", short: "Short (8.5 x 11 in)" } as const;
export type Paper = keyof typeof PAPERS;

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

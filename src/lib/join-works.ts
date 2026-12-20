import { readDocument, type Block } from "./document";
import { placePhotos, type PhotoPart } from "./photos";
import { withSavedParts, type SavedParts } from "./saved-details";
import type { WorkPhoto } from "./work";

// One saved work as it goes in a file: its text, where its photos go and its saved
// parts. `templateKind` is set when the text has the AI's own lab worksheet header.
export type WorkPiece = {
  text: string;
  templateKind?: string;
  parts: PhotoPart[];
  photos: WorkPhoto[];
  saved: SavedParts;
};

// Lays out each work as its own page does, then joins them in order, with one line
// between two works. Nothing else is added, and no words change.
export const joinWorks = (pieces: WorkPiece[]): Block[] =>
  pieces.flatMap(({ text, templateKind, parts, photos, saved }, i) => [
    ...(i > 0 ? [{ type: "rule" as const }] : []),
    ...withSavedParts(placePhotos(readDocument(text, templateKind), parts, photos), saved),
  ]);

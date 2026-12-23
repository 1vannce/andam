// What client files need to know about saved work. No imports: src/lib/work.ts, which reads
// stored work, brings Zod and every course pack with it, which the browser does not need.

// The `templateKind` of a note the user wrote in the app. It is saved work with no format,
// so it opens, downloads and deletes the same way. No format may have this kind.
export const NOTE_KIND = "my-note";

// Saved work to read when studying: the user's own notes, and what these formats make.
export const READ_KINDS = [NOTE_KIND, "simple-notes", "reviewer"] as const;

// The most things in one study set. A page lays them all out.
export const MAX_IN_SET = 40;

// The most notes that can go in one prompt.
export const MAX_NOTES = 100;

// A server action takes 1 MB at most, and a letter can take 3 bytes.
export const MAX_WORK_LENGTH = 200_000;

export const MAX_PHOTOS = 40;
export const MAX_CAPTION_LENGTH = 300;

// Photo types the browser can turn into a picture in the Word and PDF files. HEIC opens
// only in Safari, so it is left out.
export const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

// A photo of the user's own, placed in a part of saved work that the AI left blank
// for photos (a "file" part, see docs/formats.md). It is an uploaded file of the
// work's Space, and the caption is the user's own.
export type WorkPhoto = { part: string; fileId: string; caption: string };

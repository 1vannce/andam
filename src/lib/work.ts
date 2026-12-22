import { z } from "zod";
import { daySchema, readDetails } from "./saved-details";
import { sectionSchema } from "./template-sections";

// A photo of the user's own, placed in a part of saved work that the AI left blank
// for photos (a "file" part, see docs/formats.md). It is an uploaded file of the
// work's Space, and the caption is the user's own.
const photo = z.object({
  part: z.string(),
  fileId: z.uuid(),
  caption: z.string(),
});
export type WorkPhoto = z.infer<typeof photo>;

// What `items.content` holds for saved work.
const content = z.object({
  text: z.string().catch(""),
  // Which template it was made with. A lab worksheet's header is drawn its own way.
  templateKind: z.string().optional().catch(undefined),
  // The parts of its format when it was saved, so a format changed or deleted later,
  // or another of her own formats, never changes where its photos and saved details
  // go. Older work has none: its parts are read from her format of the same kind.
  parts: z.array(sectionSchema).optional().catch(undefined),
  photos: z.array(photo).catch([]),
  // The day it was saved on the user's device. Only work saved since the app draws
  // saved details has it: older work has the AI's own header and blanks in its text.
  savedOn: daySchema.optional().catch(undefined),
  // The saved details of that day. A detail that was empty then uses today's.
  details: z.record(z.string(), z.unknown()).catch({}).transform(readDetails),
});

export const readWork = (value: unknown) => content.parse(value);

// The `templateKind` of a note the user wrote in the app. It is saved work with no format,
// so it opens, downloads and deletes the same way. No format may have this kind.
export const NOTE_KIND = "my-note";

// The most notes that can go in one prompt.
export const MAX_NOTES = 100;

// A server action takes 1 MB at most, and a letter can take 3 bytes.
export const MAX_WORK_LENGTH = 200_000;

export const MAX_PHOTOS = 40;
export const MAX_CAPTION_LENGTH = 300;

// Photo types the browser can turn into a picture in the Word and PDF files. HEIC opens
// only in Safari, so it is left out.
export const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

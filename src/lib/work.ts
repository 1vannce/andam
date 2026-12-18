import { z } from "zod";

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
  photos: z.array(photo).catch([]),
});

export const readWork = (value: unknown) => content.parse(value);

// A server action takes 1 MB at most, and a letter can take 3 bytes.
export const MAX_WORK_LENGTH = 200_000;

export const MAX_PHOTOS = 40;
export const MAX_CAPTION_LENGTH = 300;

// Photo types the browser can turn into a picture in the Word and PDF files. HEIC opens
// only in Safari, so it is left out.
export const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

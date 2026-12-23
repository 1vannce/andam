import { z } from "zod";
import { daySchema, readDetails } from "./saved-details";
import { sectionSchema } from "./template-sections";
import type { WorkPhoto } from "./work-limits";

// Client files import these from ./work-limits, so the course packs stay on the server.
export * from "./work-limits";

const photo: z.ZodType<WorkPhoto> = z.object({
  part: z.string(),
  fileId: z.uuid(),
  caption: z.string(),
});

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

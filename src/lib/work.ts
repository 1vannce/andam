import { z } from "zod";

// What `items.content` holds for saved work.
const content = z.object({
  text: z.string().catch(""),
  // Which template it was made with. A lab worksheet's header is drawn its own way.
  templateKind: z.string().optional().catch(undefined),
});

export const readWork = (value: unknown) => content.parse(value);

// A server action takes 1 MB at most, and a letter can take 3 bytes.
export const MAX_WORK_LENGTH = 200_000;

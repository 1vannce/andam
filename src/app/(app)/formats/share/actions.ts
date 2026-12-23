"use server";

import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { countClassPackJoin, readClassPack } from "@/db";
import { addSharedFormats, shareFormats } from "@/db/class-packs";
import { describeError } from "@/db/describe-error";
import { classPacks, templates } from "@/db/schema";
import { type ChangeResult, changeAsUser } from "@/lib/change-as-user";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import { MAX_CLASS_PACKS, MAX_PACK_FORMATS, MAX_PACK_NAME } from "../limits";
import { ownFormatSchema } from "../own-format";

const NOT_FOUND = "No formats have this code. Check it with the person who gave it.";

// Makes a code for some of the user's formats. It keeps a copy of each as it is now, and
// only what a format is: never saved details, files, work or the user's name.
export async function shareClassPack(input: { name: string; formatIds: string[] }) {
  return changeAsUser(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "Type a name for what you share.")
        .max(MAX_PACK_NAME, "Use a name of 80 characters or fewer."),
      formatIds: z
        .array(z.uuid())
        .min(1, "Pick at least one format.")
        .max(MAX_PACK_FORMATS, "Pick 20 formats or fewer."),
    }),
    input,
    async (tx, { name, formatIds }, ownerId) => {
      const rows = await tx.query.templates.findMany({
        columns: { name: true, kind: true, sections: true, rules: true },
        where: inArray(templates.id, formatIds),
        orderBy: templates.name,
      });
      if (rows.length !== new Set(formatIds).size) return [];
      // Old codes stay until the user stops them.
      if ((await tx.$count(classPacks)) >= MAX_CLASS_PACKS) return [];
      const formats = rows.map(({ name, kind, sections, rules }) =>
        ownFormatSchema.parse({ name, sections: readSections(kind, sections), rules }),
      );
      return shareFormats(tx, ownerId, { name, formats });
    },
  );
}

// The code stops working. Classmates keep the formats they already added.
export async function stopSharing(input: { id: string }) {
  return changeAsUser(z.object({ id: z.uuid() }), input, (tx, { id }) =>
    tx.delete(classPacks).where(eq(classPacks.id, id)).returning({ id: classPacks.id }),
  );
}

// Adds the formats behind a code as the user's own. `added` is 0 when they have them all.
export async function joinClassPack(input: {
  code: string;
}): Promise<ChangeResult & { added?: number }> {
  await requireUser();
  const code = z.string().max(40).safeParse(input.code);
  if (!code.success) return { error: NOT_FOUND };
  const pack = await readClassPack(code.data);
  // The row is another user's, who could have written it past the app. So it is checked again.
  const formats = z.array(ownFormatSchema).safeParse(pack?.formats);
  if (!formats.success) return { error: NOT_FOUND };

  let added = 0;
  const result = await changeAsUser(z.object({}), {}, async (tx, _input, ownerId) => {
    added = await addSharedFormats(tx, ownerId, formats.data);
    return [added];
  });
  if (result.error) return result;
  if (added > 0) {
    // Only a number for the one who shared, so the formats stay added if it fails.
    await countClassPackJoin(code.data).catch((error) =>
      console.error("A join was not counted.", describeError(error)),
    );
  }
  return { added };
}

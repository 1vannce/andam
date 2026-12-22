import { eq } from "drizzle-orm";
import { formatsOfPacks, type StoredSection } from "../lib/template-sections";
import type { Tx } from "./as-user";
import { profiles, templates } from "./schema";

type Format = { name: string; kind: string; sections: StoredSection[]; rules: string[] };

// Adds the formats of a kind the user does not have, and changes nothing they have.
// It can run as the database owner, who sees every user's rows, so it names the user.
export async function addMissingFormats(
  tx: Tx,
  ownerId: string,
  formats: Format[],
): Promise<number> {
  const owned = await tx
    .select({ kind: templates.kind })
    .from(templates)
    .where(eq(templates.ownerId, ownerId));
  const missing = formats.filter(
    ({ kind }) => !owned.some((template) => template.kind === kind),
  );
  if (missing.length > 0) {
    await tx
      .insert(templates)
      .values(missing.map((format) => ({ ownerId, ...format })));
  }
  return missing.length;
}

// Saves the user's course and adds the formats of its pack and the core pack. Formats of
// an earlier course stay. Returns the changed profile, or nothing if there is none.
export async function startCourse(
  tx: Tx,
  ownerId: string,
  { course, courseName = null }: { course: string; courseName?: string | null },
) {
  // First, since it locks the profile: a second tap then waits, and finds the formats.
  const changed = await tx
    .update(profiles)
    .set({ course, courseName })
    .where(eq(profiles.ownerId, ownerId))
    .returning({ ownerId: profiles.ownerId });
  if (changed.length > 0) await addMissingFormats(tx, ownerId, formatsOfPacks([course]));
  return changed;
}

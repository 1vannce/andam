import { eq, sql } from "drizzle-orm";
import type { Db, Tx } from "./as-user";
import { makeCode, normalizeCode } from "./invites";
import { classPacks, templates, type SharedFormat } from "./schema";
import { OWN_KIND, type StoredSection } from "../lib/template-sections";

// Shares the formats as they are now, and gives the code. As the user, inside row level security.
export async function shareFormats(
  tx: Tx,
  ownerId: string,
  { name, formats }: { name: string; formats: SharedFormat[] },
) {
  return tx
    .insert(classPacks)
    .values({ ownerId, name, formats, code: makeCode() })
    .returning({ code: classPacks.code });
}

export type ClassPack = { name: string; formats: SharedFormat[] };

// What is behind a code, or nothing. It runs as the database owner, since the pack is another
// user's, so it needs the whole code and never says whose it is.
export async function findClassPack(db: Db, typed: string): Promise<ClassPack | undefined> {
  return db.transaction(async (tx) => {
    const [pack] = await tx
      .select({ name: classPacks.name, formats: classPacks.formats })
      .from(classPacks)
      .where(eq(classPacks.code, normalizeCode(typed)));
    return pack;
  });
}

// One more person joined. Also as the database owner.
export async function countJoin(db: Db, typed: string): Promise<void> {
  await db.transaction((tx) =>
    tx
      .update(classPacks)
      .set({ joined: sql`${classPacks.joined} + 1` })
      .where(eq(classPacks.code, normalizeCode(typed))),
  );
}

// Adds the shared formats as the user's own, and leaves out any they already have as it is,
// so joining twice adds nothing twice. Returns how many were added.
export async function addSharedFormats(
  tx: Tx,
  ownerId: string,
  formats: SharedFormat[],
): Promise<number> {
  const same = (a: { name: string; sections: StoredSection[]; rules: string[] }, b: SharedFormat) =>
    a.name === b.name &&
    sameJson(a.sections, b.sections) &&
    sameJson(a.rules, b.rules);
  const owned = await tx
    .select({ name: templates.name, sections: templates.sections, rules: templates.rules })
    .from(templates)
    .where(eq(templates.kind, OWN_KIND));
  const missing = formats.filter((format) => !owned.some((own) => same(own, format)));
  if (missing.length > 0) {
    await tx
      .insert(templates)
      .values(missing.map((format) => ({ ownerId, kind: OWN_KIND, ...format })));
  }
  return missing.length;
}

// Postgres gives the keys of an object back in its own order.
const sameJson = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(sorted)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([key, inner]) => [key, sorted(inner)]),
        )
      : value;

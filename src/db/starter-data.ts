import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { normalizeEmail } from "../lib/allowlist";
import { SUBJECT_COLORS } from "../lib/subject-colors";
import { PACKS, formatsOfPacks, readSections, storedSectionSchema } from "../lib/template-sections";
import { switchToUser, type Db, type Tx } from "./as-user";
import {
  MODES,
  THEMES,
  profiles,
  spaces,
  starterData,
  templates,
} from "./schema";

// Starter data saved before blank kinds still has parts in the old shape. They are
// read into the new shape here, so a first sign-in claims them as new rows.
const templateSchema = z
  .strictObject({
    name: z.string().min(1),
    kind: z.string().min(1),
    sections: z.array(storedSectionSchema),
    rules: z.array(z.string().min(1)),
  })
  .transform((template) => ({
    ...template,
    sections: readSections(template.kind, template.sections),
  }));

const personSchema = z.strictObject({
  email: z.string().transform(normalizeEmail).pipe(z.email()),
  name: z.string().min(1),
  theme: z.enum(THEMES).optional(),
  mode: z.enum(MODES).optional(),
  welcomeMessage: z.string().min(1).optional(),
  // The course packs they get, by ID, besides the core pack. Education if left out.
  packs: z.array(z.string().refine((id) => PACKS.some((pack) => pack.id === id))).optional(),
  spaces: z.array(
    z.strictObject({
      name: z.string().min(1),
      kind: z.string().min(1).optional(),
    }),
  ),
});

// The starting formats, from seed/packs/
export const templatesFileSchema = z.array(templateSchema);

// seed/private.json and seed/example.json
export const peopleFileSchema = z.strictObject({
  people: z
    .array(personSchema)
    .refine(
      (people) => new Set(people.map((p) => p.email)).size === people.length,
      "each email may appear only once",
    ),
});

const storedSchema = personSchema
  .omit({ email: true, packs: true })
  .extend({ templates: templatesFileSchema });

// Stores each person's data until they sign in. Safe to run again: it updates
// data nobody has claimed yet. An account that already claimed its data only gets
// the templates of its packs of a kind it does not have. Nothing it has is changed.
export async function saveStarterData(
  db: Db,
  people: z.infer<typeof peopleFileSchema>["people"],
  starterTemplates: z.infer<typeof templatesFileSchema>,
): Promise<{ saved: number; alreadyClaimed: number; templatesAdded: number }> {
  return db.transaction(async (tx) => {
    let saved = 0;
    let templatesAdded = 0;
    for (const { email, packs = ["education"], ...person } of people) {
      const kinds = new Set(formatsOfPacks(packs).map(({ kind }) => kind));
      const formats = starterTemplates.filter(({ kind }) => kinds.has(kind));
      const data = storedSchema.parse({
        ...person,
        templates: formats,
      });
      const rows = await tx
        .insert(starterData)
        .values({ email, data })
        .onConflictDoUpdate({
          target: starterData.email,
          set: { data, updatedAt: new Date() },
          setWhere: isNull(starterData.claimedAt),
        })
        .returning({ email: starterData.email });
      saved += rows.length;
      // The statement above locks the row even when it changes nothing, so a
      // second seed or a first sign-in at the same time cannot add duplicates.
      if (rows.length === 0) {
        templatesAdded += await addMissingTemplates(tx, email, formats);
      }
    }
    return { saved, alreadyClaimed: people.length - saved, templatesAdded };
  });
}

async function addMissingTemplates(
  tx: Tx,
  email: string,
  starterTemplates: z.infer<typeof templatesFileSchema>,
): Promise<number> {
  const [claim] = await tx
    .select({ ownerId: starterData.claimedBy })
    .from(starterData)
    .where(eq(starterData.email, email));
  const ownerId = claim?.ownerId;
  // Empty when the account was deleted after the claim.
  if (!ownerId) return 0;

  // This runs as the database owner, who sees every user's rows, so name the user.
  const owned = await tx
    .select({ kind: templates.kind })
    .from(templates)
    .where(eq(templates.ownerId, ownerId));
  const missing = starterTemplates.filter(
    ({ kind }) => !owned.some((template) => template.kind === kind),
  );
  if (missing.length > 0) {
    await tx
      .insert(templates)
      .values(missing.map((template) => ({ ownerId, ...template })));
  }
  return missing.length;
}

// Runs at every sign-in. `email` must be the verified one from the session.
// The first time starter data is waiting for it, that data becomes the user's own rows.
export async function setUpAccount(
  db: Db,
  user: { id: string; email: string },
): Promise<void> {
  await db.transaction(async (tx) => {
    // Marks and reads in one statement, so two sign-ins at once cannot both claim.
    // If anything below fails, the claim rolls back too.
    const [claimed] = await tx
      .update(starterData)
      .set({ claimedBy: user.id, claimedAt: sql`now()` })
      .where(
        and(
          eq(starterData.email, normalizeEmail(user.email)),
          isNull(starterData.claimedAt),
        ),
      )
      .returning({ data: starterData.data });

    // A profile is the database's proof that the app let this user in: the Storage
    // rules ask for one. So users may not add their own, and this runs as the owner.
    if (!claimed) {
      await tx
        .insert(profiles)
        .values({ ownerId: user.id })
        .onConflictDoNothing();
      return;
    }

    const data = storedSchema.parse(claimed.data);
    const profile = {
      name: data.name,
      theme: data.theme,
      mode: data.mode,
      welcomeMessage: data.welcomeMessage,
    };
    await tx
      .insert(profiles)
      .values({ ownerId: user.id, ...profile })
      .onConflictDoUpdate({
        target: profiles.ownerId,
        set: profile,
        // Keep a profile the user has already filled in.
        setWhere: isNull(profiles.name),
      });

    await switchToUser(tx, user.id);
    if (data.spaces.length > 0) {
      await tx
        .insert(spaces)
        // Each starting subject gets the next color, as a new one does in the app.
        .values(
          data.spaces.map((space, i) => ({
            ownerId: user.id,
            color: SUBJECT_COLORS[i % SUBJECT_COLORS.length],
            ...space,
          })),
        );
    }
    if (data.templates.length > 0) {
      await tx
        .insert(templates)
        .values(data.templates.map((t) => ({ ownerId: user.id, ...t })));
    }
  });
}

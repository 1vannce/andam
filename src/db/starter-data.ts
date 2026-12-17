import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { normalizeEmail } from "../lib/allowlist";
import { switchToUser, type Db } from "./as-user";
import {
  MODES,
  THEMES,
  profiles,
  spaces,
  starterData,
  templates,
} from "./schema";

const templateSchema = z.strictObject({
  name: z.string().min(1),
  kind: z.string().min(1),
  sections: z.array(
    z.strictObject({
      title: z.string().min(1),
      instructions: z.string().min(1),
      leaveBlank: z.boolean(),
    }),
  ),
  rules: z.array(z.string().min(1)),
});

const personSchema = z.strictObject({
  email: z.string().transform(normalizeEmail).pipe(z.email()),
  name: z.string().min(1),
  theme: z.enum(THEMES).optional(),
  mode: z.enum(MODES).optional(),
  welcomeMessage: z.string().min(1).optional(),
  spaces: z.array(
    z.strictObject({
      name: z.string().min(1),
      kind: z.string().min(1).optional(),
    }),
  ),
});

// seed/templates.json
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
  .omit({ email: true })
  .extend({ templates: templatesFileSchema });

// Stores each person's data until they sign in. Safe to run again: it updates
// data nobody has claimed yet and leaves claimed data alone.
export async function saveStarterData(
  db: Db,
  people: z.infer<typeof peopleFileSchema>["people"],
  starterTemplates: z.infer<typeof templatesFileSchema>,
): Promise<{ saved: number; alreadyClaimed: number }> {
  return db.transaction(async (tx) => {
    let saved = 0;
    for (const { email, ...person } of people) {
      const data = storedSchema.parse({
        ...person,
        templates: starterTemplates,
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
    }
    return { saved, alreadyClaimed: people.length - saved };
  });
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
        .values(data.spaces.map((space) => ({ ownerId: user.id, ...space })));
    }
    if (data.templates.length > 0) {
      await tx
        .insert(templates)
        .values(data.templates.map((t) => ({ ownerId: user.id, ...t })));
    }
  });
}

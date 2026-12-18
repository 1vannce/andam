"use server";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { LANGUAGES, MODES, THEMES, profiles } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import type { LanguageChoice } from "@/lib/language";
import type { Look } from "@/lib/look";
import { detailsChangeSchema } from "@/lib/saved-details";

const lookSchema = z.object({ theme: z.enum(THEMES), mode: z.enum(MODES) });

export async function saveLook(input: Look) {
  return changeAsUser(lookSchema, input, (tx, look, ownerId) =>
    tx
      .update(profiles)
      .set(look)
      .where(eq(profiles.ownerId, ownerId))
      .returning({ ownerId: profiles.ownerId }),
  );
}

const languageSchema = z
  .object({
    language: z.enum(LANGUAGES),
    languageMix: z.enum(LANGUAGES).nullable(),
  })
  .refine(({ language, languageMix }) => language !== languageMix, {
    message: "Pick a second language that is not the same as the first.",
  });

// The language of the app text, and the second language the AI may mix in.
export async function saveLanguage(input: LanguageChoice) {
  return changeAsUser(languageSchema, input, (tx, choice, ownerId) =>
    tx
      .update(profiles)
      .set(choice)
      .where(eq(profiles.ownerId, ownerId))
      .returning({ ownerId: profiles.ownerId }),
  );
}

// "Bisaya touches": on keeps a few friendly lines in Bisaya, off writes them plainly.
export async function saveTouches(input: { bisayaTouches: boolean }) {
  return changeAsUser(
    z.object({ bisayaTouches: z.boolean() }),
    input,
    (tx, choice, ownerId) =>
      tx
        .update(profiles)
        .set(choice)
        .where(eq(profiles.ownerId, ownerId))
        .returning({ ownerId: profiles.ownerId }),
  );
}

// Changes some of the saved details used in every Space. An empty value takes one out.
export async function saveDetails(input: { details: Record<string, string> }) {
  return changeAsUser(
    z.object({ details: detailsChangeSchema }),
    input,
    (tx, { details }, ownerId) =>
      tx
        .update(profiles)
        .set({
          details: sql`jsonb_strip_nulls(${profiles.details} || ${JSON.stringify(details)}::jsonb)`,
        })
        .where(eq(profiles.ownerId, ownerId))
        .returning({ ownerId: profiles.ownerId }),
  );
}

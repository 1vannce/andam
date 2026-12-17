"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { MODES, THEMES, profiles } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import type { Look } from "@/lib/look";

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

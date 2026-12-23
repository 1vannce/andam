"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { addMissingFormats } from "@/db/course";
import { profiles } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import { workFormatsOf } from "@/lib/template-sections";

// Adds the work formats of the user's course that they do not have yet.
export async function addWorkFormats() {
  return changeAsUser(z.object({}), {}, async (tx, _input, ownerId) => {
    // The lock makes a second tap wait, so it finds the formats and adds none twice.
    const [profile] = await tx
      .select({ course: profiles.course })
      .from(profiles)
      .where(eq(profiles.ownerId, ownerId))
      .for("update");
    const formats = workFormatsOf(profile?.course);
    if (formats.length === 0) return [];
    await addMissingFormats(tx, ownerId, formats);
    return formats;
  });
}

"use server";

import { eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { spaces } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import { MAX_MEETINGS, MAX_SUBJECTS, scheduleSchema } from "@/lib/study-load";
import { SUBJECT_COLORS, nextColor } from "@/lib/subject-colors";

const subjectsSchema = z
  .array(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "Type a name for each subject you keep.")
        .max(80, "Use a name of 80 characters or fewer."),
      color: z.enum(SUBJECT_COLORS, "Pick one of the colors.").nullable(),
      meetings: scheduleSchema,
    }),
  )
  .min(1, "Keep at least one subject.")
  .max(MAX_SUBJECTS, "Use 20 subjects or fewer.");

// Sets up subjects from the rows the user checked on the study load page. A subject
// with the same name as one they already have (not archived) gets the schedule, if
// the row has one, and a color only if it has none. The rest become new subjects.
// Rows with the same name are one subject with all their class times. Only these
// rows reach the server: the study load file stays on the device.
export async function applyStudyLoad(input: {
  subjects: { name: string; color: string | null; meetings: unknown[] }[];
}) {
  return changeAsUser(
    z.object({ subjects: subjectsSchema }),
    input,
    async (tx, { subjects }, ownerId) => {
      const active = await tx
        .select({ id: spaces.id, name: spaces.name, color: spaces.color })
        .from(spaces)
        .where(isNull(spaces.archivedAt));
      const used = active.map(({ color }) => color);
      const merged = new Map<string, (typeof subjects)[number]>();
      for (const subject of subjects) {
        const key = subject.name.toLocaleLowerCase();
        const into = merged.get(key);
        if (into) into.meetings = [...into.meetings, ...subject.meetings].slice(0, MAX_MEETINGS);
        else merged.set(key, { ...subject, meetings: [...subject.meetings] });
      }
      const changed: { id: string }[] = [];
      for (const [key, { name, color, meetings }] of merged) {
        const schedule = meetings.length > 0 ? meetings : null;
        const match = active.find((space) => space.name.toLocaleLowerCase() === key);
        if (match) {
          const picked = match.color ?? color ?? nextColor(used);
          if (!match.color) used.push(picked);
          const rows = await tx
            .update(spaces)
            // A row with no class times leaves the subject's schedule as it was.
            .set(schedule ? { schedule, color: picked } : { color: picked })
            .where(eq(spaces.id, match.id))
            .returning({ id: spaces.id });
          changed.push(...rows);
          continue;
        }
        const picked = color ?? nextColor(used);
        used.push(picked);
        const rows = await tx
          .insert(spaces)
          .values({ ownerId, name, color: picked, schedule })
          .returning({ id: spaces.id });
        changed.push(...rows);
      }
      return changed;
    },
  );
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { startCourse } from "@/db/course";
import { and, eq } from "drizzle-orm";
import { profiles } from "@/db/schema";
import { changeAsUser } from "@/lib/change-as-user";
import { COURSES } from "@/lib/template-sections";
import { MAX_COURSE_NAME, OTHER } from "./limits";

const courseSchema = z
  .object({
    course: z.enum([...COURSES.map(({ id }) => id), OTHER], "Pick a program."),
    courseName: z
      .string()
      .trim()
      .max(MAX_COURSE_NAME, "Use a program name of 80 characters or fewer."),
  })
  .refine(({ course, courseName }) => course !== OTHER || courseName !== "", {
    message: "Type the name of your program.",
  })
  // A name typed before picking a listed course is not kept.
  .transform(({ course, courseName }) => ({
    course,
    courseName: course === OTHER ? courseName : null,
  }));

// Saves the course and adds its formats, then shows them, with three to try first.
export async function saveCourse(input: { course: string | null; courseName: string }) {
  const result = await changeAsUser(courseSchema, input, (tx, choice, ownerId) =>
    startCourse(tx, ownerId, choice),
  );
  if (result.error) return result;
  redirect("/formats?try=1");
}

// Asks for a pack for the course the user typed. See `countTypedCourses` in src/db/course.ts.
export async function requestPack() {
  return changeAsUser(z.object({}), {}, (tx, _input, ownerId) =>
    tx
      .update(profiles)
      .set({ packRequestedAt: new Date() })
      .where(and(eq(profiles.ownerId, ownerId), eq(profiles.course, OTHER)))
      .returning({ ownerId: profiles.ownerId }),
  );
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { startCourse } from "@/db/course";
import { changeAsUser } from "@/lib/change-as-user";
import { COURSES } from "@/lib/template-sections";
import { MAX_COURSE_NAME, OTHER } from "./limits";

const courseSchema = z
  .object({
    course: z.enum([...COURSES.map(({ id }) => id), OTHER], "Pick a course."),
    courseName: z
      .string()
      .trim()
      .max(MAX_COURSE_NAME, "Use a course name of 80 characters or fewer."),
  })
  .refine(({ course, courseName }) => course !== OTHER || courseName !== "", {
    message: "Type the name of your course.",
  })
  // A name typed before picking a listed course is not kept.
  .transform(({ course, courseName }) => ({
    course,
    courseName: course === OTHER ? courseName : null,
  }));

// Saves the course and adds its formats, then shows them.
export async function saveCourse(input: { course: string | null; courseName: string }) {
  const result = await changeAsUser(courseSchema, input, (tx, choice, ownerId) =>
    startCourse(tx, ownerId, choice),
  );
  if (result.error) return result;
  redirect("/formats");
}

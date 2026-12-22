"use client";

import { useId, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSave } from "@/lib/use-save";
import { saveCourse } from "./actions";
import { MAX_COURSE_NAME, OTHER } from "./limits";

// `courses` comes from the server, so the packs and their formats stay out of the browser.
export function CoursePicker({
  courses,
  saved,
}: {
  courses: { id: string; name: string }[];
  saved: { course: string | null; courseName: string | null };
}) {
  const [course, setCourse] = useState(saved.course);
  const [courseName, setCourseName] = useState(saved.courseName ?? "");
  const { pending, error, save } = useSave();
  const id = useId();

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        save(() => saveCourse({ course, courseName }));
      }}
    >
      <fieldset>
        <legend className="sr-only">
          <Say k="course.question" />
        </legend>
        <div className="space-y-2">
          {[...courses, { id: OTHER, name: null }].map((option) => (
            <label
              key={option.id}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card px-4 outline-offset-2 outline-ring has-checked:border-input has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={`${id}-course`}
                required
                className="size-4 shrink-0 accent-accent-foreground outline-none"
                checked={course === option.id}
                onChange={() => setCourse(option.id)}
              />
              <span>{option.name ?? <Say k="course.other" />}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {course === OTHER && (
        <div className="max-w-xl space-y-2">
          <label htmlFor={`${id}-name`} className="block font-semibold">
            <Say k="course.otherName" />
          </label>
          <Input
            id={`${id}-name`}
            value={courseName}
            onChange={(event) => setCourseName(event.target.value)}
            required
            maxLength={MAX_COURSE_NAME}
            autoComplete="off"
            aria-describedby={`${id}-note`}
            className="bg-card"
          />
          <p id={`${id}-note`} className="text-sm text-muted-foreground">
            <Say k="course.otherNote" />
          </p>
        </div>
      )}

      {saved.course && (
        <p className="text-muted-foreground">
          <Say k="course.keeps" />
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending} className="max-sm:w-full">
        <Say k={pending ? "common.saving" : "common.save"} />
      </Button>
    </form>
  );
}

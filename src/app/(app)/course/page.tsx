import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Bone, Skeleton } from "@/components/skeleton";
import { getProfile } from "@/lib/profile";
import { COURSES } from "@/lib/template-sections";
import { CoursePicker } from "./course-picker";

export const metadata: Metadata = { title: "Your course" };

// Opens after a first sign-in, and from Settings.
export default function CoursePage() {
  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k="course.question" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="course.text" />
        </p>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            <div className="space-y-2">
              {[...COURSES, "other"].map((_, i) => (
                <Bone key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          </Skeleton>
        }
      >
        <Picker />
      </Suspense>
    </div>
  );
}

async function Picker() {
  const profile = await getProfile();
  return (
    <CoursePicker
      courses={COURSES}
      saved={{ course: profile?.course ?? null, courseName: profile?.courseName ?? null }}
    />
  );
}

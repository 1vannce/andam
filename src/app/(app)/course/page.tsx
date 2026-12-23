import type { Metadata } from "next";
import { Suspense } from "react";
import { Say } from "@/components/say";
import { Bone, Skeleton } from "@/components/skeleton";
import { getProfile } from "@/lib/profile";
import { COURSES } from "@/lib/template-sections";
import { SettingsPage } from "../settings/settings-page";
import { CoursePicker } from "./course-picker";
import { OTHER } from "./limits";
import { RequestPack } from "./request-pack";

export const metadata: Metadata = { title: "Your program" };

// Opens after a first sign-in, and from Settings.
export default function CoursePage() {
  return (
    <SettingsPage title={<Say k="course.question" />} text={<Say k="course.text" />}>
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
    </SettingsPage>
  );
}

async function Picker() {
  const profile = await getProfile();
  return (
    <div className="space-y-8">
      <CoursePicker
        courses={COURSES}
        saved={{ course: profile?.course ?? null, courseName: profile?.courseName ?? null }}
      />
      {profile?.course === OTHER && profile.courseName && (
        <RequestPack courseName={profile.courseName} asked={profile.packRequestedAt !== null} />
      )}
    </div>
  );
}

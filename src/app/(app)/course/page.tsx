import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Bone, Skeleton } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { getProfile } from "@/lib/profile";
import { COURSES } from "@/lib/template-sections";
import { CoursePicker } from "./course-picker";
import { OTHER } from "./limits";
import { RequestPack } from "./request-pack";
import { SetupLook } from "./setup-look";

export const metadata: Metadata = { title: "Your program" };

// Opens after a first sign-in, and from Settings.
export default function CoursePage() {
  return (
    <div className="max-w-3xl space-y-8">
      <div className="space-y-2">
        {/* As tall as the way back, so the title stays where it is. */}
        <div className="flex min-h-12 items-center">
          <Suspense>
            <Top />
          </Suspense>
        </div>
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

// Someone new has no program and no formats yet, so there is nothing to go back to. Others
// came from Settings, also those whose formats were set up for them.
async function Top() {
  const [profile, format] = await Promise.all([
    getProfile(),
    queryAsUser((tx) => tx.query.templates.findFirst({ columns: { id: true } })),
  ]);
  if (profile?.course || format) {
    return (
      <BackLink href="/settings">
        <Say k="nav.settings" />
      </BackLink>
    );
  }
  return (
    <p className="font-semibold">
      <SetupLook />
      <Say k="course.setup" />
    </p>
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

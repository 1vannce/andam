import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { Bone, FieldBones, SectionBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { readDetails } from "@/lib/saved-details";
import { readSavedLabels } from "@/lib/saved-labels";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { COURSES } from "@/lib/template-sections";
import { TOUR_PAGES } from "@/lib/tour";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "./language-picker";
import { LookPicker } from "./look-picker";
import { SavedDetailsForm } from "./saved-details-form";
import { TourReplay } from "./tour-replay";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="max-w-3xl space-y-12">
      <PageTitle>
        <Say k="nav.settings" />
      </PageTitle>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          <Say k="language.title" />
        </h2>
        <Suspense
          fallback={
            <Skeleton>
              <LanguageBones />
            </Skeleton>
          }
        >
          <SavedLanguage />
        </Suspense>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          <Say k="look.title" />
        </h2>
        <Suspense
          fallback={
            <Skeleton>
              <LookBones />
            </Skeleton>
          }
        >
          <SavedLook />
        </Suspense>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          <Say k="course.title" />
        </h2>
        <Suspense
          fallback={
            <Skeleton>
              <Bone className="w-64 max-w-full" />
              <Bone className="h-13 w-48 rounded-lg" />
            </Skeleton>
          }
        >
          <SavedCourse />
        </Suspense>
      </section>
      <Suspense
        fallback={
          <Skeleton>
            <SectionBones>
              <Bone className="w-full" />
              <Bone className="h-6 w-32" />
              <div className="grid gap-4 lg:grid-cols-2">
                <FieldBones />
                <FieldBones />
              </div>
            </SectionBones>
          </Skeleton>
        }
      >
        <SavedDetails />
      </Suspense>
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">
            <Say k="settings.guide" />
          </h2>
          <p className="text-muted-foreground">
            <Say k="tour.settingsText" />
          </p>
        </div>
        <Suspense
          fallback={
            <Skeleton>
              <div className="space-y-2">
                {TOUR_PAGES.map((page) => (
                  <Bone key={page} className="h-12 rounded-lg" />
                ))}
              </div>
            </Skeleton>
          }
        >
          <Tours />
        </Suspense>
      </section>
      {/* Already installed: nothing to explain. */}
      <section className="space-y-3 [@media(display-mode:standalone)]:hidden">
        <h2 className="text-xl font-semibold">
          <Say k="install.title" />
        </h2>
        <p>
          <strong className="font-semibold">iPhone:</strong>{" "}
          <Say k="install.iphone" />
        </p>
        <p>
          <strong className="font-semibold">Android:</strong>{" "}
          <Say k="install.android" />
        </p>
        <p className="text-muted-foreground">
          <Say k="install.signIn" />
        </p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          <Say k="settings.account" />
        </h2>
        <Suspense
          fallback={
            <Skeleton>
              <Bone className="w-64 max-w-full" />
            </Skeleton>
          }
        >
          <Email />
        </Suspense>
        <SignOutButton />
      </section>
    </div>
  );
}

// The 3 languages, the Bisaya touches, then the AI heading and the one to mix in.
const LanguageBones = () => (
  <div className="space-y-6">
    <div className="space-y-3">
      <Bone className="w-32" />
      <div className="grid gap-2 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-12 rounded-lg" />
        ))}
      </div>
    </div>
    <div className="space-y-1">
      <div className="flex min-h-11 items-center gap-3">
        <Bone className="size-5 shrink-0" />
        <Bone className="w-36" />
      </div>
      <div className="pl-8">
        <Bone className="w-full max-w-md" />
      </div>
    </div>
    <div className="space-y-4 pt-6">
      <Bone className="h-7 w-32" />
      <div className="sm:w-72">
        <FieldBones />
      </div>
    </div>
  </div>
);

// The 4 theme tiles, then light or dark.
const LookBones = () => (
  <div className="space-y-6">
    <div className="space-y-3">
      <Bone className="w-16" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    </div>
    <div className="space-y-3">
      <Bone className="w-28" />
      <div className="grid gap-2 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-12 rounded-lg" />
        ))}
      </div>
    </div>
  </div>
);

async function Tours() {
  const user = await requireUser();
  return <TourReplay userId={user.id} />;
}

async function Email() {
  const user = await requireUser();
  return (
    <p className="break-words">
      <Say k="settings.signedInAs" args={[user.email ?? ""]} />
    </p>
  );
}

async function SavedDetails() {
  const { details, profile } = await queryAsUser(async (tx) => ({
    details: await readSavedLabels(tx),
    profile: await tx.query.profiles.findFirst({ columns: { details: true } }),
  }));
  const { labels, usedIn } = details;
  if (labels.length === 0) return null;
  return (
    <section id="saved-details" className="scroll-mt-8 space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">
          <Say k="details.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="details.text" />
        </p>
      </div>
      <SavedDetailsForm
        labels={labels}
        usedIn={usedIn}
        saved={readDetails(profile?.details)}
      />
    </section>
  );
}

async function SavedCourse() {
  const profile = await getProfile();
  const name =
    profile?.courseName ?? COURSES.find(({ id }) => id === profile?.course)?.name;
  return (
    <>
      <p className="break-words">{name ?? <Say k="course.none" />}</p>
      <Link href="/course" className={cn(buttonVariants({ variant: "outline" }))}>
        <Say k={name ? "course.change" : "course.pick"} />
      </Link>
    </>
  );
}

async function SavedLanguage() {
  const profile = await getProfile();
  return (
    <LanguagePicker
      saved={{
        language: profile?.language ?? "en",
        languageMix: profile?.languageMix ?? null,
      }}
      savedTouches={profile?.bisayaTouches ?? true}
    />
  );
}

async function SavedLook() {
  const profile = await getProfile();
  return (
    <LookPicker
      saved={{
        theme: profile?.theme ?? "black-and-white",
        mode: profile?.mode ?? "system",
      }}
    />
  );
}

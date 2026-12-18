import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { Bone, FieldBones, SectionBones, Skeleton } from "@/components/skeleton";
import { SignOutButton } from "@/components/sign-out-button";
import { queryAsUser } from "@/db";
import { readDetails } from "@/lib/saved-details";
import { readSavedLabels } from "@/lib/saved-labels";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { OpenGuide } from "../guide";
import { LookPicker } from "./look-picker";
import { SavedDetailsForm } from "./saved-details-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="max-w-3xl space-y-12">
      <PageTitle>Settings</PageTitle>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">Theme</h2>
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
      <Suspense
        fallback={
          <Skeleton>
            <SectionBones>
              <Bone className="w-full" />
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
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">How Andam works</h2>
        <OpenGuide />
      </section>
      {/* Already installed: nothing to explain. */}
      <section className="space-y-3 [@media(display-mode:standalone)]:hidden">
        <h2 className="text-xl font-semibold">Install on your phone</h2>
        <p>
          <strong className="font-semibold">iPhone:</strong> open Andam in Safari,
          tap Share, then Add to Home Screen.
        </p>
        <p>
          <strong className="font-semibold">Android:</strong> open Andam in Chrome,
          tap the three dots, then Install app or Add to Home screen.
        </p>
        <p className="text-muted-foreground">
          The installed app may ask you to sign in once more.
        </p>
      </section>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">Account</h2>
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

// The 4 theme tiles, then light or dark.
const LookBones = () => (
  <div className="space-y-6">
    <div className="space-y-3">
      <Bone className="w-16" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-24 rounded-[12px]" />
        ))}
      </div>
    </div>
    <div className="space-y-3">
      <Bone className="w-28" />
      <div className="grid gap-2 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Bone key={i} className="h-11 rounded-[12px]" />
        ))}
      </div>
    </div>
  </div>
);

async function Email() {
  const user = await requireUser();
  return <p className="break-words">Signed in as {user.email}</p>;
}

async function SavedDetails() {
  const { labels, profile } = await queryAsUser(async (tx) => ({
    labels: await readSavedLabels(tx),
    profile: await tx.query.profiles.findFirst({ columns: { details: true } }),
  }));
  if (labels.length === 0) return null;
  return (
    <section id="saved-details" className="scroll-mt-8 space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Saved details</h2>
        <p className="text-muted-foreground">
          Andam puts these in your saved work, such as in a header, so you never
          type them in a task. A Space can have its own. The date is added for you.
        </p>
      </div>
      <SavedDetailsForm labels={labels} saved={readDetails(profile?.details)} />
    </section>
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

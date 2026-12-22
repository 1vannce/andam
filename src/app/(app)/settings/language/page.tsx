import type { Metadata } from "next";
import { Suspense } from "react";
import { Bone, FieldBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { getProfile } from "@/lib/profile";
import { LanguagePicker } from "../language-picker";
import { SettingsPage } from "../settings-page";

export const metadata: Metadata = { title: "Language" };

export default function LanguagePage() {
  return (
    <SettingsPage title={<Say k="language.title" />} text={<Say k="settings.savesItself" />}>
      <Suspense
        fallback={
          <Skeleton>
            <LanguageBones />
          </Skeleton>
        }
      >
        <SavedLanguage />
      </Suspense>
    </SettingsPage>
  );
}

// The 3 languages, the Bisaya touches, then the AI heading and the one to mix in.
const LanguageBones = () => (
  <div className="space-y-6">
    <div className="space-y-3">
      <Bone className="h-8 w-56" />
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
      <Bone className="h-8 w-32" />
      <div className="sm:w-72">
        <FieldBones />
      </div>
    </div>
  </div>
);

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

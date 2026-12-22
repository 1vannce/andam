import type { Metadata } from "next";
import { Suspense } from "react";
import { Bone, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { getProfile } from "@/lib/profile";
import { LookPicker } from "../look-picker";
import { SettingsPage } from "../settings-page";

export const metadata: Metadata = { title: "Look" };

export default function LookPage() {
  return (
    <SettingsPage title={<Say k="settings.look" />} text={<Say k="settings.savesItself" />}>
      <Suspense
        fallback={
          <Skeleton>
            {/* The 4 theme tiles, then light or dark. */}
            <div className="space-y-3">
              <Bone className="h-8 w-24" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <Bone key={i} className="h-28 rounded-xl" />
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <Bone className="h-8 w-36" />
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((i) => (
                  <Bone key={i} className="h-24 rounded-lg" />
                ))}
              </div>
            </div>
          </Skeleton>
        }
      >
        <SavedLook />
      </Suspense>
    </SettingsPage>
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

import type { Metadata } from "next";
import { Suspense } from "react";
import { getProfile } from "@/lib/profile";
import { LookPicker } from "./look-picker";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-12">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">Theme</h2>
        <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
          <SavedLook />
        </Suspense>
      </section>
    </div>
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

import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageTitle } from "@/components/page-title";
import { SignOutButton } from "@/components/sign-out-button";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { LookPicker } from "./look-picker";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-12">
      <PageTitle>Settings</PageTitle>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">Theme</h2>
        <Suspense fallback={<Loading />}>
          <SavedLook />
        </Suspense>
      </section>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">Account</h2>
        <Suspense fallback={<Loading />}>
          <Email />
        </Suspense>
        <SignOutButton />
      </section>
    </div>
  );
}

async function Email() {
  const user = await requireUser();
  return <p className="break-words">Signed in as {user.email}</p>;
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

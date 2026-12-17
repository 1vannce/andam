import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageTitle } from "@/components/page-title";
import { SignOutButton } from "@/components/sign-out-button";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { OpenGuide } from "../guide";
import { LookPicker } from "./look-picker";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="max-w-3xl space-y-12">
      <PageTitle>Settings</PageTitle>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">Theme</h2>
        <Suspense fallback={<Loading />}>
          <SavedLook />
        </Suspense>
      </section>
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

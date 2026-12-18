import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { SignOutButton } from "@/components/sign-out-button";
import { queryAsUser } from "@/db";
import { readDetails } from "@/lib/saved-details";
import { readSavedLabels } from "@/lib/saved-labels";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { OpenGuide } from "../guide";
import { LanguagePicker } from "./language-picker";
import { LookPicker } from "./look-picker";
import { SavedDetailsForm } from "./saved-details-form";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="max-w-3xl space-y-12">
      <PageTitle>
        <Say k="nav.settings" />
      </PageTitle>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">
          <Say k="language.title" />
        </h2>
        <Suspense fallback={<Loading />}>
          <SavedLanguage />
        </Suspense>
      </section>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">
          <Say k="look.title" />
        </h2>
        <Suspense fallback={<Loading />}>
          <SavedLook />
        </Suspense>
      </section>
      <Suspense fallback={<Loading />}>
        <SavedDetails />
      </Suspense>
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">
          <Say k="settings.guide" />
        </h2>
        <OpenGuide />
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
      <section className="space-y-5">
        <h2 className="text-xl font-semibold">
          <Say k="settings.account" />
        </h2>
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
  return (
    <p className="break-words">
      <Say k="settings.signedInAs" args={[user.email ?? ""]} />
    </p>
  );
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
        <h2 className="text-xl font-semibold">
          <Say k="details.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="details.text" />
        </p>
      </div>
      <SavedDetailsForm labels={labels} saved={readDetails(profile?.details)} />
    </section>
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

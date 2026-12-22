import type { Metadata } from "next";
import { Suspense } from "react";
import { Bone, FieldBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { readDetails } from "@/lib/saved-details";
import { readSavedLabels } from "@/lib/saved-labels";
import { SavedDetailsForm } from "../saved-details-form";
import { SettingsPage } from "../settings-page";

export const metadata: Metadata = { title: "My details" };

export default function DetailsPage() {
  return (
    <SettingsPage title={<Say k="settings.details" />} text={<Say k="details.text" />}>
      <Suspense
        fallback={
          <Skeleton>
            {/* The box to fill from a file, then the first group. */}
            <Bone className="h-48 rounded-xl" />
            <div className="space-y-4">
              <Bone className="h-6 w-32" />
              <div className="grid gap-4 lg:grid-cols-2">
                <FieldBones />
                <FieldBones />
              </div>
            </div>
          </Skeleton>
        }
      >
        <SavedDetails />
      </Suspense>
    </SettingsPage>
  );
}

async function SavedDetails() {
  const { details, profile } = await queryAsUser(async (tx) => ({
    details: await readSavedLabels(tx),
    profile: await tx.query.profiles.findFirst({ columns: { details: true } }),
  }));
  const { labels, usedIn } = details;
  if (labels.length === 0) {
    return (
      <p>
        <Say k="settings.noDetails" />
      </p>
    );
  }
  return (
    <section>
      {/* The groups below are level 3, as on a subject's page. */}
      <h2 className="sr-only">
        <Say k="details.title" />
      </h2>
      <SavedDetailsForm labels={labels} usedIn={usedIn} saved={readDetails(profile?.details)} />
    </section>
  );
}

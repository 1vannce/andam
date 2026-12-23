import { Suspense } from "react";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import type { TourPage } from "@/lib/tour";
import { PageTour, PageTourHint } from "./page-tour";

// This page's tour (src/lib/tour.ts), after the first visit's welcome and invite.
// It knows the account only once signed in, so it waits in its own Suspense.
export function Tour({ page }: { page: TourPage }) {
  return (
    <Suspense>
      <TourFor page={page} />
    </Suspense>
  );
}

async function TourFor({ page }: { page: TourPage }) {
  const user = await requireUser();
  const message = (await getProfile())?.welcomeMessage;
  return <PageTour userId={user.id} page={page} waitForWelcome={Boolean(message)} />;
}

// After "Show again" in Settings, for the tour that starts once a saved work is opened.
export function TourHint() {
  return (
    <Suspense>
      <Hint />
    </Suspense>
  );
}

async function Hint() {
  const user = await requireUser();
  return <PageTourHint userId={user.id} />;
}

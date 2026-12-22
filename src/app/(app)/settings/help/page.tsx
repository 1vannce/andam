import type { Metadata } from "next";
import { Suspense } from "react";
import { RowBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { requireUser } from "@/lib/session";
import { TOUR_PAGES } from "@/lib/tour";
import { SettingsPage } from "../settings-page";
import { TourReplay } from "../tour-replay";

export const metadata: Metadata = { title: "Help" };

export default function HelpPage() {
  return (
    <SettingsPage title={<Say k="settings.help" />}>
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold">
            <Say k="settings.guide" />
          </h2>
          <p className="text-muted-foreground">
            <Say k="tour.settingsText" />
          </p>
        </div>
        <Suspense
          fallback={
            <Skeleton>
              <RowBones count={TOUR_PAGES.length} sub end />
            </Skeleton>
          }
        >
          <Tours />
        </Suspense>
      </section>
      {/* Already installed: nothing to explain. */}
      <section className="space-y-3 [@media(display-mode:standalone)]:hidden">
        <h2 className="text-2xl font-semibold">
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
    </SettingsPage>
  );
}

async function Tours() {
  const user = await requireUser();
  return <TourReplay userId={user.id} />;
}

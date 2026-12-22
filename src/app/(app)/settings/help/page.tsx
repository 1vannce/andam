import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bone, ButtonBone, FieldBones, RowBones, SectionBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { contactEmail } from "@/lib/contact";
import { requireUser } from "@/lib/session";
import { TOUR_PAGES } from "@/lib/tour";
import { cn } from "@/lib/utils";
import { ReportProblem } from "../report-problem";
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
      <Suspense
        fallback={
          <Skeleton>
            <SectionBones>
              <FieldBones />
              <ButtonBone />
              <Bone className="w-3/5" />
              <ButtonBone />
            </SectionBones>
          </Skeleton>
        }
      >
        <Report />
      </Suspense>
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
      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">
          <Say k="privacy.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="privacy.text" />
        </p>
        <Link href="/privacy" className={cn(buttonVariants({ variant: "outline" }))}>
          <Say k="privacy.open" />
        </Link>
      </section>
    </SettingsPage>
  );
}

async function Tours() {
  const user = await requireUser();
  return <TourReplay userId={user.id} />;
}

// With no address set, there is nobody to write to, so it is left out.
async function Report() {
  await requireUser();
  const email = await contactEmail();
  return email ? <ReportProblem email={email} /> : null;
}

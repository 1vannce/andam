import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { Guide } from "../guide";
import { WorkCards, listWork } from "../items/work-cards";
import { Today } from "./today";
import { TodayBones } from "./today-view";
import { Welcome } from "./welcome";

// The greeting and the templates are in ./layout.tsx. This comes after them.
export default function HomePage() {
  return (
    <>
      {/* On a phone, Today is above the formats, in ./layout.tsx. */}
      <Suspense fallback={<TodayBones className="mb-8 max-lg:hidden" />}>
        <Today className="mb-8 max-lg:hidden" />
      </Suspense>
      <Suspense>
        <RecentWork />
      </Suspense>
      <Suspense>
        <FirstVisit />
      </Suspense>
    </>
  );
}

async function RecentWork() {
  const rows = await queryAsUser((tx) => listWork(tx).limit(3));
  if (rows.length === 0) {
    // Only to fill the empty side on a laptop. On a phone, the templates are enough.
    return (
      <div className="max-lg:hidden">
        <EmptyState
          title={<Say k="home.start" />}
          example={<Say k="home.startText" />}
        >
          <Link href="/formats" className={cn(buttonVariants())}>
            <Say k="home.seeFormats" />
          </Link>
        </EmptyState>
      </div>
    );
  }
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">
          <Say k="nav.items" />
        </h2>
        <Link
          href="/items"
          className="-mr-2 inline-flex min-h-12 items-center rounded-lg px-2 font-semibold text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Say k="home.seeAll" />
        </Link>
      </div>
      <WorkCards rows={rows} />
    </section>
  );
}

async function FirstVisit() {
  const user = await requireUser();
  const message = (await getProfile())?.welcomeMessage;
  return (
    <>
      {message && <Welcome userId={user.id} message={message} />}
      <Guide userId={user.id} afterWelcome={Boolean(message)} />
    </>
  );
}

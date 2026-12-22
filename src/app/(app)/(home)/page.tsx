import { ArrowRightIcon, GearSixIcon, NotePencilIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Bone, Skeleton, TileBones } from "@/components/skeleton";
import { SubjectTiles } from "@/components/subject-tiles";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { firstName, getProfile } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import type { PlainKey } from "@/lib/text";
import { cn } from "@/lib/utils";
import { WorkCards, listWork } from "../items/work-cards";
import { listSubjects } from "../spaces/list-subjects";
import { Tour } from "../tour";
import { Due, Today } from "./today";
import { TodayDate } from "./today-date";
import { TodayBones } from "./today-view";
import { Welcome } from "./welcome";

// The other subjects are one tap away, on the Subjects page.
const MAX_SUBJECTS = 6;
const SUBJECT_COLUMNS = "xl:grid-cols-3";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <TodayDate />
            <PageTitle>
              <Suspense fallback={<Say k="home.greeting" args={[""]} />}>
                <Greeting />
              </Suspense>
            </PageTitle>
            <p className="text-base text-muted-foreground">
              <Say k="home.question" />
            </p>
          </div>
          {/* The bottom bar has no room for Settings. From 768 px it is in the side menu. */}
          <Link
            href="/settings"
            className={cn(buttonVariants({ variant: "outline" }), "md:hidden")}
          >
            <GearSixIcon aria-hidden data-icon="inline-start" />
            <Say k="nav.settings" />
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/formats"
            data-tour="home-start"
            className={cn(buttonVariants(), "max-sm:w-full")}
          >
            <Say k="home.start" />
          </Link>
          <Link
            href="/items/new"
            className={cn(buttonVariants({ variant: "outline" }), "max-sm:w-full")}
          >
            <NotePencilIcon aria-hidden data-icon="inline-start" />
            <Say k="note.start" />
          </Link>
        </div>
      </div>
      {/* On a laptop, today's classes are on the right. The page scrolls as one. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-12">
        <div className="min-w-0 lg:col-start-2">
          <Suspense fallback={<TodayBones />}>
            <div data-tour="home-today" className="space-y-8">
              <Due />
              <Today />
            </div>
          </Suspense>
        </div>
        <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
          <Suspense
            fallback={
              <Skeleton>
                <Bone className="h-7 w-40" />
                <TileBones count={MAX_SUBJECTS} className={SUBJECT_COLUMNS} />
              </Skeleton>
            }
          >
            <Subjects />
          </Suspense>
          <Suspense>
            <RecentWork />
          </Suspense>
        </div>
      </div>
      <Suspense>
        <FirstVisit />
      </Suspense>
      <Tour page="home" />
    </div>
  );
}

// "Kumusta, Ana!" as one line. Text right after a line that changes with the
// language would be read with a gap, as in "Kumusta , Ana!".
async function Greeting() {
  const name = firstName((await getProfile())?.name);
  return <Say k="home.greeting" args={[name ?? ""]} />;
}

// A heading with a way to the whole list.
const SeeAll = ({ title, href }: { title: PlainKey; href: string }) => (
  <div className="flex items-center justify-between gap-4">
    <h2 className="text-xl font-semibold">
      <Say k={title} />
    </h2>
    <Link
      href={href}
      className={cn(buttonVariants({ variant: "gray" }))}
    >
      <Say k="home.seeAll" />
      <ArrowRightIcon aria-hidden data-icon="inline-end" />
    </Link>
  </div>
);

async function Subjects() {
  const { active } = await queryAsUser(listSubjects);
  if (active.length === 0) {
    return (
      <EmptyState title={<Say k="spaces.empty" />} example={<Say k="spaces.emptyText" />}>
        <Link href="/spaces" className={cn(buttonVariants({ variant: "outline" }))}>
          <Say k="spaces.add" />
        </Link>
      </EmptyState>
    );
  }
  return (
    <section data-tour="home-subjects" className="space-y-3">
      <SeeAll title="home.subjects" href="/spaces" />
      <SubjectTiles subjects={active.slice(0, MAX_SUBJECTS)} className={SUBJECT_COLUMNS} />
    </section>
  );
}

async function RecentWork() {
  const rows = await queryAsUser((tx) => listWork(tx).limit(3));
  if (rows.length === 0) return null;
  return (
    <section className="space-y-3">
      <SeeAll title="nav.items" href="/items" />
      <WorkCards rows={rows} />
    </section>
  );
}

// The welcome message, once. The page tour's invite waits for it (../tour.tsx).
async function FirstVisit() {
  const user = await requireUser();
  const message = (await getProfile())?.welcomeMessage;
  return message ? <Welcome userId={user.id} message={message} /> : null;
}

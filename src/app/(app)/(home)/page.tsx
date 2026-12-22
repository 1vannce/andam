import {
  ArrowRightIcon,
  GearSixIcon,
  NotePencilIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { BUDDY_CARD, SheetBuddy } from "@/components/sheet-buddy";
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
import { Due, Today, TodayLine } from "./today";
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
        {/* The bottom bar has no room for Settings. From 768 px it is in the side menu, and
            the date is in the card. */}
        <div className="flex items-center justify-between gap-4 md:hidden">
          <TodayDate />
          <Link href="/settings" className={cn(buttonVariants({ variant: "outline" }))}>
            <GearSixIcon aria-hidden data-icon="inline-start" />
            <Say k="nav.settings" />
          </Link>
        </div>
        <section
          className={cn(
            BUDDY_CARD,
            "flex items-center justify-between gap-2 bg-paper-purple py-4 pr-3 pl-4 md:gap-8 md:px-8 md:py-6",
          )}
        >
          {/* As tall as a name and a count of two lines each, so nothing moves on a phone
              when they come in. */}
          <div className="flex min-h-33 min-w-0 flex-col justify-center gap-1 wrap-anywhere">
            <div className="max-md:hidden">
              <TodayDate />
            </div>
            <PageTitle>
              <Suspense fallback={<Say k="home.greeting" args={[""]} />}>
                <Greeting />
              </Suspense>
            </PageTitle>
            <p className="min-h-12 text-muted-foreground md:min-h-6">
              <Suspense>
                <TodayLine />
              </Suspense>
            </p>
            <Start className="mt-3 flex-wrap max-md:hidden" />
          </div>
          <SheetBuddy pose="wave" className="size-28 md:size-42" />
        </section>
        {/* Under the card on a phone, where a thumb reaches it. */}
        <Start className="flex-col md:hidden" />
      </div>
      {/* On a laptop, today's classes are on the right. The page scrolls as one. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-12">
        <div className="min-w-0 lg:col-start-2">
          <Suspense fallback={<TodayBones />}>
            <div data-tour="home-today" className="space-y-8">
              <Today />
              <Due />
            </div>
          </Suspense>
        </div>
        <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
          <Suspense
            fallback={
              <Skeleton>
                <Bone className="h-12 w-40" />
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

// The main button, and the way to a new note. On the page twice, with one shown.
const Start = ({ className }: { className: string }) => (
  <div className={cn("flex gap-2", className)}>
    <Link href="/formats" data-tour="home-start" className={buttonVariants()}>
      <PencilSimpleIcon aria-hidden data-icon="inline-start" />
      <Say k="home.start" />
    </Link>
    <Link href="/items/new" className={buttonVariants({ variant: "outline" })}>
      <NotePencilIcon aria-hidden data-icon="inline-start" />
      <Say k="note.start" />
    </Link>
  </div>
);

// "Kumusta, Ana!" as one line. Text right after a line that changes with the
// language would be read with a gap, as in "Kumusta , Ana!".
async function Greeting() {
  const name = firstName((await getProfile())?.name);
  return <Say k="home.greeting" args={[name ?? ""]} />;
}

// A heading with a way to the whole list.
const SeeAll = ({ title, href }: { title: PlainKey; href: string }) => (
  <div className="flex items-center justify-between gap-4">
    <h2 className="text-2xl font-semibold">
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
        {/* Opens the box for its name. See ../spaces/add-space.tsx. */}
        <Link href="/spaces#add" className={cn(buttonVariants({ variant: "outline" }))}>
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

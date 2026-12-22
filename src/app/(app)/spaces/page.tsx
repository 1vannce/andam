import { ArchiveIcon, CaretDownIcon, FileArrowUpIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Skeleton, TileBones } from "@/components/skeleton";
import { SubjectTiles } from "@/components/subject-tiles";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { cn } from "@/lib/utils";
import { AddSpace } from "./add-space";
import { Tour } from "../tour";
import { listSubjects } from "./list-subjects";

export const metadata: Metadata = { title: "Subjects" };

export default function SpacesPage() {
  return (
    <div className="space-y-8">
      <AddSpace
        title={
          <div className="space-y-2">
            <PageTitle>
              <Say k="nav.spaces" />
            </PageTitle>
            <p className="text-muted-foreground">
              <Say k="spaces.intro" />
            </p>
          </div>
        }
        load={
          <Link
            href="/spaces/study-load"
            data-tour="subjects-load"
            className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
          >
            <FileArrowUpIcon aria-hidden data-icon="inline-start" />
            <Say k="spaces.fromLoad" />
          </Link>
        }
        tour={<Tour page="subjects" />}
      />
      <Suspense
        fallback={
          <Skeleton>
            <TileBones count={6} large />
          </Skeleton>
        }
      >
        <SpaceList />
      </Suspense>
    </div>
  );
}

async function SpaceList() {
  const { active, archived } = await queryAsUser(listSubjects);

  return (
    <>
      {active.length === 0 ? (
        // The way to add one is the main button, right above.
        <EmptyState title={<Say k="spaces.empty" />} example={<Say k="spaces.emptyText" />} />
      ) : (
        <div data-tour="subjects-tiles">
          <SubjectTiles subjects={active} large />
        </div>
      )}
      {archived.length > 0 && (
        <details className="group/archived">
          {/* A summary drawn as a button has no marker, so the caret says it opens. */}
          <summary className={cn(buttonVariants({ variant: "gray" }), "mb-3 cursor-pointer")}>
            <ArchiveIcon aria-hidden data-icon="inline-start" />
            <Say k="common.archivedCount" args={[archived.length]} />
            <CaretDownIcon
              aria-hidden
              data-icon="inline-end"
              className="size-4 group-open/archived:rotate-180"
            />
          </summary>
          <SubjectTiles subjects={archived} large />
        </details>
      )}
    </>
  );
}

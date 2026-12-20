import { asc, count } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Bone, ButtonBone, Skeleton, TileBones } from "@/components/skeleton";
import { SubjectTiles } from "@/components/subject-tiles";
import { queryAsUser } from "@/db";
import { items, spaces } from "@/db/schema";
import { AddSpace } from "./add-space";

export const metadata: Metadata = { title: "Subjects" };

export default function SpacesPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k="nav.spaces" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="spaces.intro" />
        </p>
        <Link
          href="/spaces/study-load"
          className="-mx-2 inline-flex min-h-12 items-center rounded-lg px-2 font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Say k="spaces.fromLoad" />
        </Link>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            {/* The box to add a subject, then the subjects. */}
            <div className="max-w-xl space-y-2">
              <Bone className="w-48" />
              <div className="flex gap-2">
                <Bone className="h-13 flex-1 rounded-lg" />
                <ButtonBone />
              </div>
            </div>
            <TileBones count={6} />
          </Skeleton>
        }
      >
        <SpaceList />
      </Suspense>
    </div>
  );
}

async function SpaceList() {
  const { all, counts } = await queryAsUser(async (tx) => ({
    all: await tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true, color: true },
      orderBy: asc(spaces.name),
    }),
    counts: await tx
      .select({ spaceId: items.spaceId, saved: count() })
      .from(items)
      .groupBy(items.spaceId),
  }));
  const tiles = all.map(({ id, name, color, archivedAt }) => ({
    id,
    name,
    color,
    archived: archivedAt !== null,
    saved: counts.find(({ spaceId }) => spaceId === id)?.saved ?? 0,
  }));
  const active = tiles.filter(({ archived }) => !archived);
  const archived = tiles.filter(({ archived }) => archived);

  return (
    <>
      {active.length === 0 ? (
        <EmptyState
          title={<Say k="spaces.empty" />}
          example={<Say k="spaces.emptyText" />}
        >
          <AddSpace />
        </EmptyState>
      ) : (
        <>
          <AddSpace />
          <SubjectTiles subjects={active} />
        </>
      )}
      {archived.length > 0 && (
        <details>
          <summary className="mb-3 cursor-pointer rounded-lg py-3 font-semibold text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <Say k="common.archivedCount" args={[archived.length]} />
          </summary>
          <SubjectTiles subjects={archived} />
        </details>
      )}
    </>
  );
}

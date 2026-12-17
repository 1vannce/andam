import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Loading, PageTitle } from "@/components/page-title";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { AddSpace } from "./add-space";
import { SpaceRow } from "./space-row";

export const metadata: Metadata = { title: "Spaces" };

export default function SpacesPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>Spaces</PageTitle>
        <p className="text-muted-foreground">
          One Space for each thing you work on, such as a subject or a project.
        </p>
      </div>
      <Suspense fallback={<Loading />}>
        <SpaceList />
      </Suspense>
    </div>
  );
}

async function SpaceList() {
  const all = await queryAsUser((tx) =>
    tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true },
      orderBy: asc(spaces.name),
    }),
  );
  const active = all.filter((space) => !space.archivedAt);
  const archived = all.filter((space) => space.archivedAt);

  return (
    <>
      {active.length === 0 ? (
        <EmptyState
          title="Wala pa. No Spaces yet"
          example="Example: Biology, or Thesis group."
        >
          <AddSpace />
        </EmptyState>
      ) : (
        <>
          <AddSpace />
          <ul className="divide-y divide-border border-y border-border">
            {active.map((space) => (
              <SpaceRow key={space.id} id={space.id} name={space.name} />
            ))}
          </ul>
        </>
      )}
      {archived.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center rounded-lg font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            Archived ({archived.length})
          </summary>
          <ul className="divide-y divide-border border-y border-border">
            {archived.map((space) => (
              <SpaceRow key={space.id} id={space.id} name={space.name} archived />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

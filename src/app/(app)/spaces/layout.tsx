import { asc } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Panes } from "@/components/panes";
import {
  Bone,
  ButtonBone,
  LIST_PANE,
  RowBones,
  Skeleton,
  TitleBones,
} from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { AddSpace } from "./add-space";
import { SpaceRow } from "./space-row";

export default function SpacesLayout({ children }: LayoutProps<"/spaces">) {
  return (
    <Suspense
      fallback={
        <Skeleton className={LIST_PANE}>
          <TitleBones line />
          <SpaceListBones />
        </Skeleton>
      }
    >
      <Panes
        list={
          <>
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
                  <SpaceListBones />
                </Skeleton>
              }
            >
              <SpaceList />
            </Suspense>
          </>
        }
      >
        {children}
      </Panes>
    </Suspense>
  );
}

// The box to add a Space, then the list of them.
const SpaceListBones = () => (
  <>
    <div className="space-y-2">
      <Bone className="w-48" />
      <div className="flex gap-2">
        <Bone className="h-13 flex-1 rounded-lg" />
        <ButtonBone />
      </div>
    </div>
    <RowBones />
  </>
);

async function SpaceList() {
  const all = await queryAsUser((tx) =>
    tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true, color: true },
      orderBy: asc(spaces.name),
    }),
  );
  const active = all.filter((space) => !space.archivedAt);
  const archived = all.filter((space) => space.archivedAt);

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
          <ul className="divide-y divide-border border-y border-border">
            {active.map((space) => (
              <SpaceRow key={space.id} id={space.id} name={space.name} color={space.color} />
            ))}
          </ul>
        </>
      )}
      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded-lg py-3 font-semibold text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <Say k="common.archivedCount" args={[archived.length]} />
          </summary>
          <ul className="divide-y divide-border border-y border-border">
            {archived.map((space) => (
              <SpaceRow key={space.id} id={space.id} name={space.name} color={space.color} archived />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { SearchList } from "@/components/search-box";
import { Bone, Skeleton, WorkBones } from "@/components/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { cn } from "@/lib/utils";
import { TourHint } from "../tour";
import { WorkCard, listWork } from "./work-cards";

export const metadata: Metadata = { title: "Saved work" };

const COLUMNS = "md:grid-cols-2 xl:grid-cols-3";

export default function ItemsPage() {
  return (
    <div className="space-y-8">
      <PageTitle>
        <Say k="nav.items" />
      </PageTitle>
      <TourHint page="item" />
      <Suspense
        fallback={
          <Skeleton>
            <Bone className="h-13 max-w-xl rounded-lg" />
            <WorkBones className={COLUMNS} />
          </Skeleton>
        }
      >
        <AllWork />
      </Suspense>
    </div>
  );
}

async function AllWork() {
  const rows = await queryAsUser((tx) => listWork(tx));
  return rows.length === 0 ? (
    <EmptyState
      title={<Say k="items.empty" />}
      example={<Say k="items.emptyText" />}
    >
      {/* Saved work starts from a format. */}
      <Link href="/formats" className={cn(buttonVariants())}>
        <Say k="items.pickFormat" />
      </Link>
    </EmptyState>
  ) : (
    <SearchList
      label="search.work"
      className={COLUMNS}
      cards={rows.map((work) => ({
        id: work.id,
        title: work.title,
        card: <WorkCard work={work} />,
      }))}
    />
  );
}

import { StackIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { SearchList } from "@/components/search-box";
import { Bone, Skeleton, WorkBones } from "@/components/skeleton";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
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
      <TourHint />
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
    <div className="space-y-4">
      {rows.length > 1 && (
        <Link
          href="/items/download"
          className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
        >
          <StackIcon aria-hidden data-icon="inline-start" />
          <Say k="together.link" />
        </Link>
      )}
      <SearchList
        label="search.work"
        className={COLUMNS}
        cards={rows.map((work) => ({
          id: work.id,
          title: work.title,
          card: <WorkCard work={work} />,
        }))}
      />
    </div>
  );
}

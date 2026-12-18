import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Panes } from "@/components/panes";
import { LIST_PANE, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { queryAsUser } from "@/db";
import { WorkRows, listWork } from "./work-rows";

export default function ItemsLayout({ children }: LayoutProps<"/items">) {
  return (
    <Suspense
      fallback={
        <Skeleton className={LIST_PANE}>
          <TitleBones />
          <RowBones sub />
        </Skeleton>
      }
    >
      <Panes
        list={
          <>
            <PageTitle>
              <Say k="nav.items" />
            </PageTitle>
            <Suspense
              fallback={
                <Skeleton>
                  <RowBones sub />
                </Skeleton>
              }
            >
              <AllWork />
            </Suspense>
          </>
        }
      >
        {children}
      </Panes>
    </Suspense>
  );
}

async function AllWork() {
  const rows = await queryAsUser((tx) => listWork(tx));
  return rows.length === 0 ? (
    <EmptyState
      title={<Say k="items.empty" />}
      example={<Say k="items.emptyText" />}
    >
      {/* Saved work starts from a format on Home. */}
      <Link href="/" className={cn(buttonVariants())}>
        <Say k="items.pickFormat" />
      </Link>
    </EmptyState>
  ) : (
    <WorkRows rows={rows} />
  );
}

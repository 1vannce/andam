import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Panes } from "@/components/panes";
import { LIST_PANE, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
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
            <PageTitle>Saved work</PageTitle>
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
      title="Wala pa. No saved work yet"
      example="Pick a template on Home, copy the prompt into your AI chat, then paste the answer back and save it."
    />
  ) : (
    <WorkRows rows={rows} />
  );
}

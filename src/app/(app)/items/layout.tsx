import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Loading, PageTitle } from "@/components/page-title";
import { Panes } from "@/components/panes";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { WorkRows, listWork } from "./work-rows";

export default function ItemsLayout({ children }: LayoutProps<"/items">) {
  return (
    <Suspense fallback={<Loading />}>
      <Panes
        list={
          <>
            <PageTitle>
              <Say k="nav.items" />
            </PageTitle>
            <Suspense fallback={<Loading />}>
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
    />
  ) : (
    <WorkRows rows={rows} />
  );
}

import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Loading, PageTitle } from "@/components/page-title";
import { Panes } from "@/components/panes";
import { queryAsUser } from "@/db";
import { WorkRows, listWork } from "./work-rows";

export default function ItemsLayout({ children }: LayoutProps<"/items">) {
  return (
    <Suspense fallback={<Loading />}>
      <Panes
        list={
          <>
            <PageTitle>Saved work</PageTitle>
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
      title="Wala pa. No saved work yet"
      example="Pick a template on Home, copy the prompt into your AI chat, then paste the answer back and save it."
    />
  ) : (
    <WorkRows rows={rows} />
  );
}

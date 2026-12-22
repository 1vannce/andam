import { NotePencilIcon } from "@phosphor-icons/react/ssr";
import { and, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { CardBones, Skeleton } from "@/components/skeleton";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { items } from "@/db/schema";
import { cn } from "@/lib/utils";
import { NOTE_KIND } from "@/lib/work";
import { WorkCards, listWork } from "../items/work-cards";

export const metadata: Metadata = { title: "Notes" };

// The notes the user wrote in the app. They are saved work too, so each opens on its
// saved work page and is also in that list.
export default function NotesPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="space-y-2">
          <PageTitle>
            <Say k="nav.notes" />
          </PageTitle>
          <p className="text-muted-foreground">
            <Say k="notes.pageText" />
          </p>
        </div>
        <Link href="/items/new" className={cn(buttonVariants(), WRAPPING)}>
          <NotePencilIcon aria-hidden data-icon="inline-start" />
          <Say k="note.start" />
        </Link>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            <CardBones />
          </Skeleton>
        }
      >
        <NoteList />
      </Suspense>
    </div>
  );
}

async function NoteList() {
  const rows = await queryAsUser((tx) =>
    // This `where` takes the place of the one in `listWork`.
    listWork(tx).where(
      and(eq(items.kind, "work"), sql`${items.content}->>'templateKind' = ${NOTE_KIND}`),
    ),
  );
  return rows.length === 0 ? (
    // The way to write one is the main button, right above.
    <EmptyState title={<Say k="notes.empty" />} example={<Say k="notes.emptyText" />} />
  ) : (
    <WorkCards rows={rows} className="md:grid-cols-2 xl:grid-cols-3" />
  );
}

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { RowBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { aiSettings } from "@/lib/ai";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Study" };

const KINDS = ["quiz", "flashcards"] as const;

// Every saved quiz and set of flashcards, newest first, to study from in one place.
// Each opens on its own saved work page, so this list has no side pane.
export default function StudyPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k="study.pageTitle" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="study.pageText" />
        </p>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            <RowBones sub />
          </Skeleton>
        }
      >
        <StudyList />
      </Suspense>
    </div>
  );
}

const templateKind = sql<string>`${items.content}->>'templateKind'`;

const listStudy = (tx: Tx) =>
  tx
    .select({ id: items.id, title: items.title, kind: templateKind, space: spaces.name })
    .from(items)
    .leftJoin(spaces, eq(items.spaceId, spaces.id))
    .where(and(eq(items.kind, "work"), inArray(templateKind, [...KINDS])))
    .orderBy(desc(items.createdAt), desc(items.id));

async function StudyList() {
  const rows = await queryAsUser(listStudy);
  if (rows.length === 0) {
    return (
      <EmptyState
        title={<Say k="study.empty" />}
        example={<Say k={aiSettings().enabled ? "study.emptyText" : "study.emptyTextNoAi"} />}
      >
        <Link href="/formats" className={cn(buttonVariants(), "w-full sm:w-auto")}>
          <Say k="nav.formats" />
        </Link>
      </EmptyState>
    );
  }
  return (
    <div className="space-y-8">
      {KINDS.map((kind) => {
        const list = rows.filter((row) => row.kind === kind);
        if (list.length === 0) return null;
        return (
          <section key={kind} className="space-y-3">
            <h2 className="text-xl font-semibold">
              <Say k={kind === "quiz" ? "study.quizzes" : "study.flashcardSets"} />
            </h2>
            <ul className="divide-y divide-border border-y border-border">
              {list.map(({ id, title, space }) => (
                <li key={id}>
                  <Link
                    href={`/items/${id}`}
                    className="block min-h-12 rounded-lg px-2 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <span className="block text-xl leading-snug font-semibold break-words">
                      {title}
                    </span>
                    {space && <span className="block break-words opacity-80">{space}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

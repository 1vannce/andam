import { CardsIcon, ListChecksIcon } from "@phosphor-icons/react/ssr";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { SectionBones, Skeleton, TileBones, TILES } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { aiSettings } from "@/lib/ai";
import { cn } from "@/lib/utils";
import { readCards } from "@/modules/study/cards";
import { readQuiz } from "@/modules/study/quiz";

export const metadata: Metadata = { title: "Study" };

const KINDS = [
  {
    kind: "quiz",
    title: "study.quizzes",
    count: "study.itemCount",
    Icon: ListChecksIcon,
    read: readQuiz,
  },
  {
    kind: "flashcards",
    title: "study.flashcardSets",
    count: "study.cardCount",
    Icon: CardsIcon,
    read: readCards,
  },
] as const;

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
            <SectionBones>
              <TileBones />
            </SectionBones>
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
    .select({
      id: items.id,
      title: items.title,
      kind: templateKind,
      space: spaces.name,
      text: sql<string | null>`${items.content}->>'text'`,
    })
    .from(items)
    .leftJoin(spaces, eq(items.spaceId, spaces.id))
    .where(and(eq(items.kind, "work"), inArray(templateKind, KINDS.map(({ kind }) => kind))))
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
      {KINDS.map(({ kind, title: heading, count: countKey, Icon, read }) => {
        const list = rows.filter((row) => row.kind === kind);
        if (list.length === 0) return null;
        return (
          <section key={kind} className="space-y-3">
            <div className="flex items-center gap-3">
              <Icon aria-hidden weight="duotone" className="size-8 shrink-0" />
              <h2 className="text-2xl font-semibold">
                <Say k={heading} />
              </h2>
              <span className="rounded-sm bg-muted px-2 py-1 text-sm font-semibold text-muted-foreground">
                {list.length}
              </span>
            </div>
            <ul className={TILES}>
              {list.map(({ id, title, space, text }) => {
                // Zero when the text is not laid out as its format asks.
                const count = read(text ?? "").length;
                return (
                  <li key={id} className="min-w-0">
                    <Link
                      href={`/items/${id}`}
                      className="flex h-full flex-col gap-2 rounded-xl border border-border bg-card p-3 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
                    >
                      {/* Read after the title, shown above it. */}
                      <span className="space-y-1">
                        <span className="block font-semibold break-words">{title}</span>
                        {space && (
                          <span className="block text-sm break-words text-muted-foreground">
                            {space}
                          </span>
                        )}
                      </span>
                      <span className="order-first flex flex-wrap items-center justify-between gap-2">
                        <Icon aria-hidden weight="duotone" className="size-8 shrink-0" />
                        {count > 0 && (
                          <span className="text-sm font-semibold">
                            <Say k={countKey} args={[count]} />
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

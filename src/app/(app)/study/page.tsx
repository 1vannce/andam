import { CardsIcon, CaretRightIcon, GraduationCapIcon, ListChecksIcon } from "@phosphor-icons/react/ssr";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { SectionBones, Skeleton, TILES, WorkBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { aiSettings } from "@/lib/ai";
import { paperIcon, paperTop } from "@/lib/subject-colors";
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
// The top has the color of its subject, and is gray with no subject or color.
// Each opens on its own saved work page, so this list has no side pane.
export default function StudyPage() {
  return (
    <div className="space-y-8">
      <PageTitle>
        <Say k="study.pageTitle" />
      </PageTitle>
      <Suspense
        fallback={
          <Skeleton>
            <SectionBones>
              <WorkBones className={TILES} />
            </SectionBones>
          </Skeleton>
        }
      >
        <StudyList />
      </Suspense>
      {/* A way to another page, so it is a card that says what is there, not a button. */}
      <Link
        href="/shelf"
        className="flex max-w-3xl items-center gap-4 rounded-xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
      >
        <span aria-hidden className={paperIcon("orange")}>
          <GraduationCapIcon weight="duotone" className="size-7" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-semibold">
            <Say k="shelf.title" />
          </span>
          <span className="block text-sm text-muted-foreground">
            <Say k="shelf.text" />
          </span>
        </span>
        <CaretRightIcon aria-hidden className="size-5 shrink-0" />
      </Link>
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
      color: spaces.color,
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
              {list.map(({ id, title, space, color, text }) => {
                // Zero when the text is not laid out as its format asks.
                const count = read(text ?? "").length;
                return (
                  <li key={id} className="min-w-0">
                    <Link
                      href={`/items/${id}`}
                      className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
                    >
                      {/* Read after the title, shown above it. */}
                      <span className="space-y-1 px-4 pt-3 pb-4">
                        <span className="block font-semibold break-words">{title}</span>
                        {space && (
                          <span className="block text-sm break-words text-muted-foreground">
                            {space}
                          </span>
                        )}
                      </span>
                      <span className={cn(paperTop(color), "order-first")}>
                        <Icon aria-hidden weight="duotone" className="size-7 shrink-0" />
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

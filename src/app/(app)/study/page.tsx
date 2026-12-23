import {
  CardsIcon,
  CaretRightIcon,
  FileTextIcon,
  GraduationCapIcon,
  ListChecksIcon,
  NotePencilIcon,
} from "@phosphor-icons/react/ssr";
import { asc, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Bone, SectionBones, Skeleton, WorkBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { SubjectChip } from "@/components/subject-chip";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { templates } from "@/db/schema";
import { paperIcon, paperTop, TOP_CORNER, type SubjectColor } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";
import { NOTE_KIND } from "@/lib/work-limits";
import { readCards } from "@/modules/study/cards";
import { readQuiz } from "@/modules/study/quiz";
import { FileKindIcon } from "../files/file-rows";
import { groupStudy, listStudy, type StudyItem } from "./list-study";
import { FewCards, StudyGroups } from "./study-groups";

export const metadata: Metadata = { title: "Study" };

// Four cards in a row on a laptop, or two beside two when a subject has both parts.
const COLUMNS = "grid-cols-2 lg:grid-cols-4";

// Everything to study from, by subject: notes, reviewers and files to read, and quizzes and
// flashcards to practice with. Each opens on its own page, so this list has no side pane.
export default function StudyPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <PageTitle>
          <Say k="study.pageTitle" />
        </PageTitle>
        {/* On a phone, the main button is as wide as the two under it. */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href="/items/new" className={cn(buttonVariants(), WRAPPING, "max-sm:col-span-2")}>
            <NotePencilIcon aria-hidden data-icon="inline-start" />
            <Say k="note.start" />
          </Link>
          {/* Until the formats are known, the buttons lead to all of them. */}
          <Suspense fallback={<MakeLinks />}>
            <MakeFromFormats />
          </Suspense>
        </div>
      </div>
      <Suspense
        fallback={
          <Skeleton>
            {/* One row for the chips, then the first subject. */}
            <div className="flex gap-2 overflow-hidden">
              {["w-14", "w-32", "w-24"].map((width, i) => (
                <Bone key={i} className={cn("h-12 shrink-0 rounded-lg", width)} />
              ))}
            </div>
            <SectionBones>
              <WorkBones className={COLUMNS} />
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

const MAKE = [
  ["quiz", "make.quiz"],
  ["flashcards", "make.flashcards"],
] as const;

function MakeLinks({ formats = [] }: { formats?: { id: string; kind: string }[] }) {
  return MAKE.map(([kind, label]) => {
    const format = formats.find((format) => format.kind === kind);
    return (
      <Link
        key={kind}
        href={format ? `/fill/${format.id}` : "/formats"}
        className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
      >
        <Say k={label} />
      </Link>
    );
  });
}

async function MakeFromFormats() {
  const formats = await queryAsUser((tx) =>
    tx.query.templates.findMany({
      columns: { id: true, kind: true },
      where: inArray(templates.kind, MAKE.map(([kind]) => kind)),
      // The first one, as src/lib/work-pieces.ts reads, when there are several of a kind.
      orderBy: asc(templates.createdAt),
    }),
  );
  return <MakeLinks formats={formats} />;
}

async function StudyList() {
  const groups = groupStudy(await queryAsUser(listStudy));
  if (groups.length === 0) {
    // The ways to make the first one are the buttons right above.
    return <EmptyState title={<Say k="study.empty" />} example={<Say k="study.emptyText" />} />;
  }
  return (
    <StudyGroups
      groups={groups.map(({ spaceId, name, color, archived, toRead, toPractice }) => {
        const parts = [
          { title: "study.toRead" as const, list: toRead },
          { title: "study.toPractice" as const, list: toPractice },
        ].filter(({ list }) => list.length > 0);
        return {
          id: spaceId ?? "none",
          name,
          section: (
            <section className="space-y-4">
              <div className="flex items-center gap-3">
                {name !== null && <SubjectChip name={name} color={color} />}
                <h2 className="min-w-0 text-2xl font-semibold wrap-anywhere">
                  {name ?? <Say k="space.none" />}
                </h2>
                {archived && (
                  <span className="shrink-0 rounded-sm bg-muted px-2 py-1 text-sm font-semibold text-muted-foreground">
                    <Say k="common.archived" />
                  </span>
                )}
              </div>
              <div className={cn("grid gap-6", parts.length > 1 && "lg:grid-cols-2 lg:gap-8")}>
                {parts.map(({ title, list }) => (
                  <FewCards
                    key={title}
                    title={title}
                    subject={name}
                    className={parts.length > 1 ? "grid-cols-2" : COLUMNS}
                    cards={list.map((item) => ({
                      id: item.id,
                      card: <StudyCard item={item} color={color} />,
                    }))}
                  />
                ))}
              </div>
            </section>
          ),
        };
      })}
    />
  );
}

const PRACTICE = {
  quiz: { name: "study.quiz", count: "study.itemCount", Icon: ListChecksIcon, read: readQuiz },
  flashcards: {
    name: "study.flashcardSets",
    count: "study.cardCount",
    Icon: CardsIcon,
    read: readCards,
  },
} as const;

// The top has the color of the subject, and is gray with no subject or color, as on Saved
// work. What is to read is a paper, so its card has a dog-ear.
function StudyCard({ item, color }: { item: StudyItem; color: SubjectColor | null }) {
  const { id, title, isFile, driveId, kind, format, text } = item;
  const practice = kind === "quiz" || kind === "flashcards" ? PRACTICE[kind] : undefined;
  // Zero when the text is not laid out as its format asks.
  const count = practice ? practice.read(text ?? "").length : 0;
  const Icon = practice?.Icon ?? FileTextIcon;

  const className = cn(
    !practice && TOP_CORNER,
    "flex h-full flex-col rounded-xl border border-border bg-card outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted",
  );
  const inside = (
    <>
      <span className="block space-y-1 px-4 pt-3 pb-4">
        <span className="block font-semibold wrap-anywhere">{title}</span>
        {practice && count > 0 && (
          <span className="block text-sm text-muted-foreground">
            <Say k={practice.count} args={[count]} />
          </span>
        )}
      </span>
      {/* Drawn above the title, but after it here, so the link's name starts with the title. */}
      <span className={cn(paperTop(color), "order-first justify-start rounded-t-xl")}>
        {isFile ? (
          <FileKindIcon title={title} driveId={driveId} weight="duotone" className="size-7 shrink-0" />
        ) : (
          <Icon aria-hidden weight="duotone" className="size-7 shrink-0" />
        )}
        <span className="min-w-0 text-sm font-semibold wrap-anywhere">
          {isFile ? (
            <Say k={driveId ? "study.driveFile" : "study.file"} />
          ) : practice ? (
            <Say k={practice.name} />
          ) : kind === NOTE_KIND ? (
            <Say k="note.text" />
          ) : (
            format
          )}
        </span>
      </span>
    </>
  );
  return isFile ? (
    // Not a `Link`, for the same reason as in ../files/file-rows.tsx.
    <a href={`/files/${id}`} target="_blank" rel="noopener" className={className}>
      {inside}
    </a>
  ) : (
    <Link href={`/items/${id}`} className={className}>
      {inside}
    </Link>
  );
}

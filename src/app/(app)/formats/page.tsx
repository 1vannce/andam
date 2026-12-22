import { CaretRightIcon, PlusIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { CardBones, Skeleton } from "@/components/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { OWN_KIND } from "@/lib/template-sections";
import type { PlainKey } from "@/lib/text";
import { cn } from "@/lib/utils";
import { MODULES, moduleOf } from "@/modules";
import { Tour, TourHint } from "../tour";
import { listTemplates } from "./list-templates";

export const metadata: Metadata = { title: "Formats" };

const GRID = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

// Every format as a paper. Tapping one opens the page to fill it in.
export default function FormatsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>
          <Say k="nav.formats" />
        </PageTitle>
        <Link
          href="/formats/new"
          data-tour="formats-own"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <PlusIcon aria-hidden data-icon="inline-start" />
          <Say k="own.make" />
        </Link>
      </div>
      <TourHint page="fill" />
      <Suspense
        fallback={
          <Skeleton>
            <div className={GRID}>
              {[0, 1, 2].map((i) => (
                <CardBones key={i} count={1} />
              ))}
            </div>
          </Skeleton>
        }
      >
        <FormatList />
      </Suspense>
      <Tour page="formats" />
    </div>
  );
}

async function FormatList() {
  const list = await queryAsUser(listTemplates);

  if (list.length === 0) {
    return (
      <EmptyState
        title={<Say k="home.noTemplates" />}
        example={<Say k="home.noTemplatesText" />}
      >
        <Link href="/course" className={cn(buttonVariants())}>
          <Say k="course.pick" />
        </Link>
      </EmptyState>
    );
  }
  // Her own formats first, then formats grouped by the module that holds them, then the rest.
  const groups = [
    {
      id: "own",
      title: "own.group" as const,
      about: undefined,
      list: list.filter(({ kind }) => kind === OWN_KIND),
    },
    ...MODULES.map((entry) => ({
      id: entry.id,
      title: entry.name,
      about: entry.about as PlainKey | undefined,
      list: list.filter(({ kind }) => entry.formats.includes(kind)),
    })),
    {
      id: "more",
      title: "module.more" as const,
      about: undefined,
      list: list.filter(({ kind }) => kind !== OWN_KIND && !moduleOf(kind)),
    },
  ].filter((group) => group.list.length > 0);

  return (
    <div data-tour="formats-list" className="space-y-8">
      {groups.map((group) => (
        <section key={group.id} className="space-y-3">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">
              <Say k={group.title} />
            </h2>
            {group.about && (
              <p className="text-muted-foreground">
                <Say k={group.about} />
              </p>
            )}
            {group.id === "study" && (
              <Link
                href="/study"
                className="-mx-2 inline-flex min-h-12 items-center rounded-lg px-2 font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <Say k="study.open" />
              </Link>
            )}
          </div>
          <FormatCards list={group.list} />
        </section>
      ))}
    </div>
  );
}

function FormatCards({ list }: { list: Awaited<ReturnType<typeof listTemplates>> }) {
  return (
    <ul className={GRID}>
      {list.map((template) => (
        <li key={template.id} className="min-w-0">
          <Link
            href={`/fill/${template.id}`}
            className="dog-ear flex h-full items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
          >
            <span className="min-w-0 space-y-1">
              <span className="block text-xl font-semibold break-words">{template.name}</span>
              <span className="line-clamp-3 text-muted-foreground">
                {template.sections.map((section) => section.title).join(", ")}
              </span>
            </span>
            <CaretRightIcon aria-hidden className="size-6 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

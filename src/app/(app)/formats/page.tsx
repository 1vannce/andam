import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { SignOutButton } from "@/components/sign-out-button";
import { CardBones, Skeleton } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { listTemplates } from "./list-templates";

export const metadata: Metadata = { title: "Formats" };

const GRID = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";

// Every format as a paper. Tapping one opens the same page as picking it on Home.
export default function FormatsPage() {
  return (
    <div className="space-y-8">
      <PageTitle>
        <Say k="nav.formats" />
      </PageTitle>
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
        <SignOutButton variant="default" />
      </EmptyState>
    );
  }
  return (
    <ul className={GRID}>
      {list.map((template) => (
        <li key={template.id}>
          <Link
            href={`/fill/${template.id}`}
            className="dog-ear flex h-full items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
          >
            <span className="min-w-0 space-y-1">
              <span className="block text-xl font-semibold">{template.name}</span>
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

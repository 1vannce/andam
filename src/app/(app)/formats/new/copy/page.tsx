import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { templates } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { isStarter, readSections } from "@/lib/template-sections";
import { cn } from "@/lib/utils";
import { listTemplates } from "../../list-templates";
import { OwnFormatForm } from "../../own-format-form";

export const metadata: Metadata = { title: "Copy an example" };

type Props = PageProps<"/formats/new/copy">;

// Her formats to copy one of. With `from`, the form that starts with all of its parts and
// rules.
export default function CopyFormatPage({ searchParams }: Props) {
  return (
    <Suspense
      fallback={
        <Skeleton>
          <TitleBones line />
          <RowBones count={6} sub />
        </Skeleton>
      }
    >
      <CopyFormat searchParams={searchParams} />
    </Suspense>
  );
}

async function CopyFormat({ searchParams }: Pick<Props, "searchParams">) {
  const picked = z.uuid().safeParse((await searchParams).from);
  const user = await requireUser();
  const source = picked.success
    ? await queryAsUser((tx) =>
        tx.query.templates.findFirst({
          columns: { id: true, name: true, kind: true, sections: true, rules: true },
          where: eq(templates.id, picked.data),
        }),
      )
    : undefined;
  if (!source) return <Examples />;

  return (
    <div className="space-y-4">
      <BackLink href="/formats/new/copy">
        <Say k="own.examples" />
      </BackLink>
      <OwnFormatForm
        key={source.id}
        userId={user.id}
        format={{
          name: source.name,
          sections: readSections(source.kind, source.sections),
          rules: source.rules,
        }}
        copyOf={source.name}
        from={source.id}
      />
    </div>
  );
}

async function Examples() {
  const list = await queryAsUser(listTemplates);
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/formats/new">
          <Say k="own.ways" />
        </BackLink>
        <PageTitle>
          <Say k="own.copy" />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k="own.copyNote" />
        </p>
      </div>
      {list.length === 0 ? (
        <EmptyState
          title={<Say k="home.noTemplates" />}
          example={<Say k="home.noTemplatesText" />}
        >
          <Link href="/course" className={cn(buttonVariants())}>
            <Say k="course.pick" />
          </Link>
        </EmptyState>
      ) : (
        <ul className="grid gap-x-8 border-t border-border md:grid-cols-2">
          {list.map(({ id, name, kind, sections }) => (
            <li key={id} className="min-w-0 border-b border-border">
              <Link
                href={`/formats/new/copy?from=${id}`}
                className="flex h-full min-h-13 items-center justify-between gap-3 rounded-lg py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
              >
                <span className="min-w-0 space-y-1 wrap-anywhere">
                  <span className="block font-semibold wrap-anywhere">{name}</span>
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {sections.map(({ title }) => title).join(", ")}
                  </span>
                  {isStarter(kind) && (
                    <span className="inline-block rounded-sm border border-border px-2 py-1 text-xs">
                      <Say k="module.starterMark" />
                    </span>
                  )}
                </span>
                <CaretRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

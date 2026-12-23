import { and, eq, not, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { ButtonBone, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { items, spaces } from "@/db/schema";
import { layOutWorks, MAX_WORKS, readWorks } from "@/lib/work-pieces";
import { ItemTab } from "../../item-tab";
import { DownloadSeveral } from "./download-several";

export const metadata: Metadata = { title: "Download several" };

type Props = PageProps<"/items/download">;

// Saved works in one file. `?space=` opens it with a subject's works picked, and `?best=1`
// with the ones marked as the best, for a portfolio.
export default function DownloadSeveralPage({ searchParams }: Props) {
  return (
    <div className="max-w-4xl space-y-4">
      <ItemTab tab="/items" />
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <RowBones count={4} />
            <ButtonBone className="w-40" />
          </Skeleton>
        }
      >
        <Load searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Load({ searchParams }: Pick<Props, "searchParams">) {
  const asked = await searchParams;
  const best = asked.best === "1";
  const wanted = best || asked.space === undefined ? undefined : z.uuid().safeParse(asked.space);
  if (wanted && !wanted.success) notFound();
  const spaceId = wanted?.data;

  const found = await queryAsUser(async (tx) => {
    const subjects = await tx
      .select({ id: spaces.id, name: spaces.name, details: spaces.details })
      .from(spaces);
    if (spaceId && !subjects.some(({ id }) => id === spaceId)) return undefined;
    // `is true`, since a work with no subject has nothing to compare.
    const isPicked = best
      ? eq(items.inPortfolio, true)
      : spaceId
        ? sql`(${items.spaceId} = ${spaceId}) is true`
        : sql`false`;
    return {
      subjects,
      picked: await readWorks(tx, and(isPicked)!),
      others: await readWorks(tx, not(isPicked)),
    };
  });
  if (!found) notFound();

  const { subjects, picked, others } = found;
  const subjectOf = (id: string | null) => subjects.find((subject) => subject.id === id);
  // The picked ones come first, then the newest of the rest, as far as one page can hold.
  const works = [...picked.works, ...others.works.slice(0, MAX_WORKS - picked.works.length)];
  const { pieces, formulas } = layOutWorks(
    {
      works,
      profile: picked.profile,
      usedTemplates: [...picked.usedTemplates, ...others.usedTemplates],
      placedFiles: [...picked.placedFiles, ...others.placedFiles],
    },
    (id) => subjectOf(id)?.details,
  );
  const more = picked.more || others.more || works.length < picked.works.length + others.works.length;
  const subject = spaceId ? subjectOf(spaceId) : undefined;
  return (
    <>
      {best ? (
        <BackLink href="/shelf">
          <Say k="shelf.title" />
        </BackLink>
      ) : subject ? (
        <BackLink href={`/spaces/${subject.id}`}>
          <Say k="together.back" />
        </BackLink>
      ) : (
        <BackLink href="/items">
          <Say k="items.all" />
        </BackLink>
      )}
      {pieces.length === 0 ? (
        <EmptyState title={<Say k="items.empty" />} example={<Say k="items.emptyText" />}>
          <Link href="/formats" className={buttonVariants()}>
            <Say k="items.pickFormat" />
          </Link>
        </EmptyState>
      ) : (
        <DownloadSeveral
          // Next.js keeps this page after a visit, so other works to start with start it again.
          key={[spaceId ?? best, ...picked.works.map(({ id }) => id).sort()].join(" ")}
          name={best ? "Portfolio" : (subject?.name ?? "Saved work")}
          best={best}
          works={pieces.map((work, i) => ({
            ...work,
            subject: subjectOf(works[i].spaceId)?.name ?? null,
          }))}
          // The oldest first, as parts are mostly made in their order.
          startWith={picked.works.map(({ id }) => id).reverse()}
          more={more ? MAX_WORKS : null}
          formulas={formulas}
        />
      )}
    </>
  );
}

import { eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { DocumentView } from "@/components/document-view";
import { FoldCard } from "@/components/fold-card";
import { Say } from "@/components/say";
import { ButtonBone, PaperBones, Skeleton, TitleBones } from "@/components/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { items, spaces } from "@/db/schema";
import { joinWorks } from "@/lib/join-works";
import { requireUser } from "@/lib/session";
import { layOutWorks, readWorks } from "@/lib/work-pieces";
import { workViewFor } from "@/modules";
import { isToPractice } from "../../../list-study";
import { KindName } from "../../kind-name";
import { readSet } from "../../read-sets";
import { Steps } from "./steps";

export const metadata: Metadata = { title: "Study" };

type Props = PageProps<"/study/sets/[setId]/go">;

// A study set from start to end, one thing at a time: what to read, the flashcards, then the
// quizzes.
export default function GoPage({ params }: Props) {
  return (
    <div className="max-w-4xl space-y-4">
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <PaperBones />
            <ButtonBone className="w-40" />
          </Skeleton>
        }
      >
        <Load params={params} />
      </Suspense>
    </div>
  );
}

async function Load({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).setId);
  if (!id.success) notFound();
  const user = await requireUser();
  const found = await queryAsUser(async (tx) => {
    const read = await readSet(tx, id.data);
    if (!read) return undefined;
    const all = [...read.toRead, ...read.toPractice];
    const ids = all.filter(({ isFile }) => !isFile).map(({ id }) => id);
    return {
      set: read.set,
      all,
      works: await readWorks(tx, ids.length > 0 ? inArray(items.id, ids) : eq(items.kind, "file")),
      subjects: await tx.select({ id: spaces.id, details: spaces.details }).from(spaces),
    };
  });
  if (!found) notFound();

  const { set, all, works, subjects } = found;
  const { pieces, formulas } = layOutWorks(
    works,
    (spaceId) => subjects.find(({ id }) => id === spaceId)?.details,
  );
  return (
    <>
      <BackLink href={`/study/sets/${set.id}`}>{set.title}</BackLink>
      <Steps
        key={set.id}
        userId={user.id}
        setId={set.id}
        steps={all.map((item) => {
          const piece = pieces.find(({ id }) => id === item.id)?.piece;
          const practice =
            piece && isToPractice(item.kind)
              ? workViewFor(item.kind ?? undefined)?.({ id: item.id, text: piece.text, aiOn: false })
              : undefined;
          return {
            id: item.id,
            title: item.title,
            kind: <KindName {...item} />,
            view: piece ? (
              practice ? (
                // Cards or questions that could not be read are only in the whole work.
                <div className="space-y-6">
                  {practice}
                  <FoldCard title={<Say k="sets.whole" />}>
                    <DocumentView blocks={joinWorks([piece])} formulas={formulas} />
                  </FoldCard>
                </div>
              ) : (
                <DocumentView blocks={joinWorks([piece])} formulas={formulas} />
              )
            ) : (
              <a
                href={`/files/${item.id}`}
                target="_blank"
                rel="noopener"
                className={buttonVariants({ variant: "outline" })}
              >
                <Say k="sets.openFile" />
              </a>
            ),
          };
        })}
      />
    </>
  );
}

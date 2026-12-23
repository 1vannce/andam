import { eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { Say } from "@/components/say";
import { ButtonBone, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { queryAsUser } from "@/db";
import { items, spaces } from "@/db/schema";
import { layOutWorks, MAX_WORKS, readWorks } from "@/lib/work-pieces";
import { Together } from "../../spaces/[spaceId]/together/together";

export const metadata: Metadata = { title: "Portfolio" };

const WORDS = {
  title: "shelf.portfolioTitle",
  intro: "shelf.portfolioIntro",
  none: "shelf.noneBest",
} as const;

// The user's best works from every subject, joined in one file as Put together does.
export default function PortfolioPage() {
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href="/shelf">
        <Say k="shelf.title" />
      </BackLink>
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <RowBones count={4} />
            <ButtonBone className="w-40" />
          </Skeleton>
        }
      >
        <Load />
      </Suspense>
    </div>
  );
}

async function Load() {
  const found = await queryAsUser(async (tx) => {
    const read = await readWorks(tx, eq(items.inPortfolio, true));
    const ids = read.works.flatMap(({ spaceId }) => spaceId ?? []);
    return {
      ...read,
      subjects:
        ids.length > 0
          ? await tx
              .select({ id: spaces.id, details: spaces.details })
              .from(spaces)
              .where(inArray(spaces.id, ids))
          : [],
    };
  });
  const { pieces, formulas } = layOutWorks(
    found,
    (spaceId) => found.subjects.find(({ id }) => id === spaceId)?.details,
  );
  return (
    <Together
      name="Portfolio"
      words={WORDS}
      works={pieces}
      more={found.more ? MAX_WORKS : null}
      formulas={formulas}
    />
  );
}

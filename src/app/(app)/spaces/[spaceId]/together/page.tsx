import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { Bone, ButtonBone, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { items, spaces } from "@/db/schema";
import { layOutWorks, MAX_WORKS, readWorks } from "@/lib/work-pieces";
import { Together } from "./together";

export const metadata: Metadata = { title: "Put together" };

type Props = PageProps<"/spaces/[spaceId]/together">;

export default function TogetherPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <Skeleton>
          <Bone className="w-40" />
          <TitleBones />
          <RowBones count={4} />
          <ButtonBone className="w-40" />
        </Skeleton>
      }
    >
      <Load params={params} />
    </Suspense>
  );
}

async function Load({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).spaceId);
  if (!id.success) notFound();
  const spaceId = id.data;

  const found = await queryAsUser(async (tx) => {
    const space = await tx.query.spaces.findFirst({
      columns: { name: true, details: true },
      where: eq(spaces.id, spaceId),
    });
    if (!space) return undefined;
    return { space, ...(await readWorks(tx, eq(items.spaceId, spaceId))) };
  });
  if (!found) notFound();

  const { space, more } = found;
  const { pieces, formulas } = layOutWorks(found, () => space.details);
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href={`/spaces/${spaceId}`}>
        <Say k="together.back" />
      </BackLink>
      <Together
        key={spaceId}
        name={space.name}
        works={pieces}
        more={more ? MAX_WORKS : null}
        formulas={formulas}
      />
    </div>
  );
}

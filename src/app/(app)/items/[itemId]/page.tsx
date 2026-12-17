import { and, asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { DocumentView } from "@/components/document-view";
import { Loading } from "@/components/page-title";
import { queryAsUser } from "@/db";
import { items, spaces } from "@/db/schema";
import { readDocument } from "@/lib/document";
import { readWork } from "@/lib/work";
import { Work } from "./work";

export const metadata: Metadata = { title: "Saved work" };

type Props = PageProps<"/items/[itemId]">;

export default function ItemPage({ params }: Props) {
  return (
    <div className="space-y-4">
      <BackLink href="/items">All saved work</BackLink>
      <Suspense fallback={<Loading />}>
        <Item params={params} />
      </Suspense>
    </div>
  );
}

async function Item({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).itemId);
  if (!id.success) notFound();

  const { item, allSpaces } = await queryAsUser(async (tx) => ({
    item: await tx.query.items.findFirst({
      columns: { id: true, title: true, spaceId: true, content: true },
      where: and(eq(items.id, id.data), eq(items.kind, "work")),
    }),
    allSpaces: await tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true },
      orderBy: asc(spaces.name),
    }),
  }));
  if (!item) notFound();

  const { text, templateKind } = readWork(item.content);
  return (
    <Work
      key={item.id}
      work={{ id: item.id, title: item.title, spaceId: item.spaceId, text, templateKind }}
      spaces={allSpaces.map(({ id, name, archivedAt }) => ({
        id,
        name,
        archived: archivedAt !== null,
      }))}
    >
      <DocumentView blocks={readDocument(text, templateKind)} />
    </Work>
  );
}

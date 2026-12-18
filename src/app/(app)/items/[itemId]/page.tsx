import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { DocumentView } from "@/components/document-view";
import { Loading } from "@/components/page-title";
import { queryAsUser } from "@/db";
import { items, spaces, templates } from "@/db/schema";
import { readDocument } from "@/lib/document";
import { extensionOf } from "@/lib/files";
import { placePhotos, type PhotoPart } from "@/lib/photos";
import { readSections } from "@/lib/template-sections";
import { PHOTO_EXTENSIONS, readWork } from "@/lib/work";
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

  const found = await queryAsUser(async (tx) => {
    const item = await tx.query.items.findFirst({
      columns: { id: true, title: true, spaceId: true, content: true },
      where: and(eq(items.id, id.data), eq(items.kind, "work")),
    });
    if (!item) return undefined;
    const work = readWork(item.content);
    const photoIds = work.photos.map(({ fileId }) => fileId);
    return {
      item,
      work,
      allSpaces: await tx.query.spaces.findMany({
        columns: { id: true, name: true, archivedAt: true },
        orderBy: asc(spaces.name),
      }),
      // The parts of the template it was made with, to know where photos go.
      template: work.templateKind
        ? await tx.query.templates.findFirst({
            columns: { kind: true, sections: true },
            where: eq(templates.kind, work.templateKind),
          })
        : undefined,
      // Photos of its Space that can be placed in it.
      spaceFiles: item.spaceId
        ? await tx.query.items.findMany({
            columns: { id: true, title: true, filePath: true },
            where: and(eq(items.spaceId, item.spaceId), eq(items.kind, "file")),
            orderBy: desc(items.createdAt),
          })
        : [],
      // Placed photos whose file is still there. A deleted one is left out.
      placedFiles:
        photoIds.length > 0
          ? await tx
              .select({ id: items.id })
              .from(items)
              .where(and(inArray(items.id, photoIds), eq(items.kind, "file")))
          : [],
    };
  });
  if (!found) notFound();

  const { item, work, allSpaces, template, spaceFiles, placedFiles } = found;
  const { text, templateKind } = work;
  const parts: PhotoPart[] = template
    ? readSections(template.kind, template.sections).map(({ title, blank }) => ({
        title,
        photos: blank === "file",
      }))
    : [];
  const present = new Set(placedFiles.map(({ id }) => id));
  const photos = work.photos.filter(({ fileId }) => present.has(fileId));
  return (
    <Work
      key={item.id}
      work={{ id: item.id, title: item.title, spaceId: item.spaceId, text, templateKind }}
      spaces={allSpaces.map(({ id, name, archivedAt }) => ({
        id,
        name,
        archived: archivedAt !== null,
      }))}
      parts={parts}
      photos={work.photos}
      missing={work.photos.map(({ fileId }) => fileId).filter((fileId) => !present.has(fileId))}
      spacePhotos={spaceFiles
        .filter(({ filePath }) =>
          PHOTO_EXTENSIONS.some((extension) => extension === extensionOf(filePath ?? "")),
        )
        .map(({ id, title }) => ({ id, title }))}
    >
      <DocumentView blocks={placePhotos(readDocument(text, templateKind), parts, photos)} />
    </Work>
  );
}

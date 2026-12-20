import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { Bone, ButtonBone, RowBones, Skeleton, TitleBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { items, spaces, templates } from "@/db/schema";
import { readDocument } from "@/lib/document";
import { drawFormulas } from "@/lib/draw-formulas";
import type { Formulas } from "@/lib/formulas";
import { placePhotos, type PhotoPart } from "@/lib/photos";
import {
  NO_SAVED_PARTS,
  drawSavedParts,
  mergeDetails,
  readDetails,
  withSavedParts,
} from "@/lib/saved-details";
import { readSections } from "@/lib/template-sections";
import { readWork } from "@/lib/work";
import { Together } from "./together";

export const metadata: Metadata = { title: "Put together" };

// The newest works of a subject that can be put together. More would make the page heavy.
const MAX_WORKS = 40;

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
    const rows = await tx.query.items.findMany({
      columns: { id: true, title: true, content: true },
      where: and(eq(items.spaceId, spaceId), eq(items.kind, "work")),
      orderBy: desc(items.updatedAt),
      limit: MAX_WORKS + 1,
    });
    const works = rows.slice(0, MAX_WORKS).map((row) => ({ ...row, work: readWork(row.content) }));
    // Older work has no parts of its own: they are read from the format of its kind.
    const kinds = [
      ...new Set(works.flatMap(({ work }) => (work.parts ? [] : (work.templateKind ?? [])))),
    ];
    const photoIds = works.flatMap(({ work }) => work.photos.map(({ fileId }) => fileId));
    return {
      space,
      works,
      more: rows.length > MAX_WORKS,
      profile: await tx.query.profiles.findFirst({ columns: { details: true } }),
      usedTemplates:
        kinds.length > 0
          ? await tx.query.templates.findMany({
              columns: { kind: true, sections: true },
              where: inArray(templates.kind, kinds),
              orderBy: asc(templates.createdAt),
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

  const { space, works, more, profile, usedTemplates, placedFiles } = found;
  const present = new Set(placedFiles.map(({ id }) => id));
  const fromSettings = readDetails(profile?.details);
  const ofSpace = readDetails(space.details);
  const formulas: Formulas = {};

  // Each work is laid out as on its own page (src/app/(app)/items/[itemId]/page.tsx).
  const pieces = works.map(({ id, title, work }) => {
    const { text, templateKind, savedOn } = work;
    const template = usedTemplates.find(({ kind }) => kind === templateKind);
    const sections =
      work.parts ?? (template ? readSections(template.kind, template.sections) : []);
    const parts: PhotoPart[] = sections.map(({ title, blank }) => ({
      title,
      photos: blank === "file",
    }));
    const hasSaved = savedOn !== undefined && sections.some(({ blank }) => blank === "saved");
    const textKind = savedOn === undefined ? templateKind : undefined;
    const saved = hasSaved
      ? drawSavedParts(sections, mergeDetails(fromSettings, ofSpace, work.details), savedOn)
      : NO_SAVED_PARTS;
    const photos = work.photos.filter(({ fileId }) => present.has(fileId));
    const blocks = withSavedParts(placePhotos(readDocument(text, textKind), parts, photos), saved);
    Object.assign(formulas, drawFormulas(blocks));
    return { id, title, piece: { text, templateKind: textKind, parts, photos, saved } };
  });

  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href={`/spaces/${spaceId}`}>
        <Say k="together.back" />
      </BackLink>
      <Together
        key={spaceId}
        spaceName={space.name}
        works={pieces}
        more={more ? MAX_WORKS : null}
        formulas={formulas}
      />
    </div>
  );
}

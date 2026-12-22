import { and, asc, desc, eq, inArray, type SQL } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { items, templates } from "@/db/schema";
import { readDocument } from "./document";
import { drawFormulas } from "./draw-formulas";
import type { Formulas } from "./formulas";
import { placePhotos, type PhotoPart } from "./photos";
import {
  NO_SAVED_PARTS,
  drawSavedParts,
  mergeDetails,
  readDetails,
  withSavedParts,
} from "./saved-details";
import { readSections } from "./template-sections";
import { readWork } from "./work";

// Several saved works at once, to join in one file. More would make the page heavy.
export const MAX_WORKS = 40;

// The newest works, with all that is needed to lay them out.
export async function readWorks(tx: Tx, where: SQL) {
  const rows = await tx.query.items.findMany({
    columns: { id: true, title: true, spaceId: true, content: true },
    where: and(where, eq(items.kind, "work")),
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
}
type Works = Awaited<ReturnType<typeof readWorks>>;

// Each work is laid out as on its own page (src/app/(app)/items/[itemId]/page.tsx).
// `detailsOf` gives the saved details of a work's subject, which win over the ones in Settings.
export function layOutWorks(
  { works, profile, usedTemplates, placedFiles }: Omit<Works, "more">,
  detailsOf: (spaceId: string | null) => unknown,
) {
  const present = new Set(placedFiles.map(({ id }) => id));
  const fromSettings = readDetails(profile?.details);
  const formulas: Formulas = {};
  const pieces = works.map(({ id, title, spaceId, work }) => {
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
    const details = mergeDetails(fromSettings, readDetails(detailsOf(spaceId)), work.details);
    const saved = hasSaved ? drawSavedParts(sections, details, savedOn) : NO_SAVED_PARTS;
    const photos = work.photos.filter(({ fileId }) => present.has(fileId));
    const blocks = withSavedParts(placePhotos(readDocument(text, textKind), parts, photos), saved);
    Object.assign(formulas, drawFormulas(blocks));
    return { id, title, piece: { text, templateKind: textKind, parts, photos, saved } };
  });
  return { pieces, formulas };
}

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AnswerCheck, countFound } from "@/components/answer-check";
import { BackLink } from "@/components/back-link";
import { DocumentView } from "@/components/document-view";
import { FoldCard } from "@/components/fold-card";
import { FullScreenReader } from "@/components/full-screen";
import { Bone, ButtonBone, PaperBones, Skeleton, TitleBones } from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { items, spaces, templates } from "@/db/schema";
import { checkAnswer, neededHeadings } from "@/lib/check-answer";
import { readDocument } from "@/lib/document";
import { drawFormulas } from "@/lib/draw-formulas";
import { extensionOf } from "@/lib/files";
import { placePhotos, type PhotoPart } from "@/lib/photos";
import {
  NO_SAVED_PARTS,
  drawSavedParts,
  mergeDetails,
  missingDetails,
  readDetails,
  withSavedParts,
} from "@/lib/saved-details";
import { aiSettings } from "@/lib/ai";
import { requireUser } from "@/lib/session";
import { examsOf, leavesOf } from "@/lib/shelf";
import { isStartingPart, OWN_KIND, readSections } from "@/lib/template-sections";
import { NOTE_KIND, PHOTO_EXTENSIONS, readWork } from "@/lib/work";
import { workViewFor } from "@/modules";
import { ItemTab } from "../../item-tab";
import { Tour } from "../../tour";
import { ShelfForm } from "./shelf-form";
import { Work } from "./work";

export const metadata: Metadata = { title: "Saved work" };
// Making flashcards or a quiz asks the AI, which can take up to 55 seconds
// (src/lib/ai/groq.ts).
export const maxDuration = 60;
// For the note editor, as in ../new/page.tsx.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

type Props = PageProps<"/items/[itemId]">;

export default function ItemPage({ params }: Props) {
  return (
    <div className="max-w-4xl space-y-4">
      <Suspense
        fallback={
          <Skeleton>
            <Bone className="w-32" />
            <div className="space-y-2">
              <TitleBones />
              <Bone className="w-32" />
            </div>
            <ButtonBone className="w-40" />
            <PaperBones />
          </Skeleton>
        }
      >
        <Item params={params} />
      </Suspense>
      <Tour page="item" />
    </div>
  );
}

async function Item({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).itemId);
  if (!id.success) notFound();
  const user = await requireUser();

  const found = await queryAsUser(async (tx) => {
    const item = await tx.query.items.findFirst({
      columns: {
        id: true,
        title: true,
        spaceId: true,
        content: true,
        reviewTopics: true,
        inPortfolio: true,
      },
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
      // The saved details its saved parts are drawn with: the Space's, else the profile's.
      profile: await tx.query.profiles.findFirst({ columns: { details: true, course: true } }),
      space: item.spaceId
        ? await tx.query.spaces.findFirst({
            columns: { details: true },
            where: eq(spaces.id, item.spaceId),
          })
        : undefined,
      // The parts of the template it was made with, to know where photos go.
      // Older work has no parts of its own: they are read from the format of its kind.
      template:
        work.templateKind && !work.parts
          ? await tx.query.templates.findFirst({
              columns: { kind: true, sections: true },
              where: eq(templates.kind, work.templateKind),
              // The same one as src/lib/work-pieces.ts reads, when she has several.
              orderBy: asc(templates.createdAt),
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

  const { item, work, allSpaces, profile, space, template, spaceFiles, placedFiles } = found;
  const { text, templateKind, savedOn } = work;
  const sections =
    work.parts ?? (template ? readSections(template.kind, template.sections) : []);
  const parts: PhotoPart[] = sections.map(({ title, blank }) => ({
    title,
    photos: blank === "file",
  }));
  // Older work has the AI's own header and blanks in its text, so nothing is added, and
  // its lab worksheet header is read from the text. Newer work gets the app's.
  const hasSaved = savedOn !== undefined && sections.some(({ blank }) => blank === "saved");
  const textKind = savedOn === undefined ? templateKind : undefined;
  // The details kept when it was saved. One that was empty then uses today's.
  const details = mergeDetails(
    readDetails(profile?.details),
    readDetails(space?.details),
    work.details,
  );
  const saved = hasSaved ? drawSavedParts(sections, details, savedOn) : NO_SAVED_PARTS;
  const present = new Set(placedFiles.map(({ id }) => id));
  const photos = work.photos.filter(({ fileId }) => present.has(fileId));
  const blocks = withSavedParts(placePhotos(readDocument(text, textKind), parts, photos), saved);
  const formulas = drawFormulas(blocks);
  const isNote = templateKind === NOTE_KIND;
  const checked =
    // Own formats all have one kind, so the format found by kind may be another one.
    sections.length > 0 && (work.parts || templateKind !== OWN_KIND)
      ? checkAnswer(
          text,
          neededHeadings(sections, isStartingPart(templateKind)),
          photos.flatMap(({ part }) =>
            neededHeadings(
              sections.filter(({ title }) => title === part),
              isStartingPart(templateKind),
            ).map(({ heading }) => heading),
          ),
        )
      : undefined;
  const view = workViewFor(templateKind)?.({ id: item.id, text, aiOn: aiSettings().enabled });
  return (
    <>
      <ItemTab tab={isNote ? "/study" : "/items"} />
      <BackLink href={isNote ? "/study" : "/items"}>
        <Say k={isNote ? "study.pageTitle" : "items.all"} />
      </BackLink>
      <Work
        key={item.id}
        work={{ id: item.id, title: item.title, spaceId: item.spaceId, text, templateKind: textKind }}
        spaces={allSpaces.map(({ id, name, archivedAt }) => ({
          id,
          name,
          archived: archivedAt !== null,
        }))}
        isNote={isNote}
        userId={user.id}
        parts={parts}
        photos={work.photos}
        missing={work.photos.map(({ fileId }) => fileId).filter((fileId) => !present.has(fileId))}
        spacePhotos={spaceFiles
          .filter(({ filePath }) =>
            PHOTO_EXTENSIONS.some((extension) => extension === extensionOf(filePath ?? "")),
          )
          .map(({ id, title }) => ({ id, title }))}
        saved={saved}
        missingDetails={hasSaved ? missingDetails(sections, details) : null}
        formulas={formulas}
        view={view}
        // Only with cards or questions that could be read, or nothing here is the main button.
        practice={Boolean(view) && (templateKind === "quiz" || templateKind === "flashcards")}
      >
        {checked && countFound(checked) > 0 && (
          <FoldCard
            title={<Say k="checkAnswer.title" />}
            value={<Say k="checkAnswer.count" args={[countFound(checked)]} />}
          >
            <AnswerCheck found={checked} />
          </FoldCard>
        )}
        <FullScreenReader title={item.title}>
          <div data-tour="item-paper">
            <DocumentView blocks={blocks} formulas={formulas} />
          </div>
        </FullScreenReader>
        <ShelfForm
          id={item.id}
          exams={examsOf(profile?.course).map((exam) => ({
            id: exam.id,
            exam: exam.exam,
            topics: exam.topics.map((topic) => ({
              id: topic.id,
              name: topic.name,
              leaves: leavesOf(topic),
            })),
          }))}
          topics={item.reviewTopics}
          portfolio={item.inPortfolio}
        />
      </Work>
    </>
  );
}

import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import {
  Bone,
  FieldBones,
  SectionBones,
  Skeleton,
  TitleBones,
} from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { items, spaces, studySetItems, studySets, templates } from "@/db/schema";
import { aiSettings } from "@/lib/ai";
import { readAiShare } from "@/lib/ai/share";
import { neededHeadings } from "@/lib/check-answer";
import { driveExtension, readDriveType } from "@/lib/drive-types";
import { extensionOf } from "@/lib/files";
import { mergeDetails, missingDetails, readDetails } from "@/lib/saved-details";
import type { SendFile } from "@/lib/send-files";
import { requireUser } from "@/lib/session";
import { guideOf, isStarter, isStartingPart, readSections } from "@/lib/template-sections";
import { NOTE_KIND, READ_KINDS } from "@/lib/work";
import { FillForm } from "./fill-form";

export const metadata: Metadata = { title: "New prompt" };

// AI help waits up to 55 seconds for an answer (src/lib/ai/groq.ts).
export const maxDuration = 60;

type Props = PageProps<"/fill/[templateId]">;

export default function FillPage({ params, searchParams }: Props) {
  return (
    <div className="max-w-4xl space-y-4">
      <BackLink href="/formats">
        <Say k="fill.back" />
      </BackLink>
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <div className="sm:w-72">
              <FieldBones />
            </div>
            <FieldBones tall />
            <Bone className="h-13 w-full rounded-lg sm:w-56" />
            <SectionBones>
              {/* The parts of the format, one line each. */}
              <div className="space-y-2">
                {[0, 1, 2, 3].map((i) => (
                  <Bone key={i} className="h-12 rounded-xl" />
                ))}
              </div>
            </SectionBones>
          </Skeleton>
        }
      >
        <Fill params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Fill({ params, searchParams }: Props) {
  const id = z.uuid().safeParse((await params).templateId);
  if (!id.success) notFound();

  // A study set links here with its ID, to have its notes and files ticked.
  const setId = z.uuid().safeParse((await searchParams).set).data;

  const user = await requireUser();
  const ai = aiSettings();
  const rows = queryAsUser(async (tx) => {
    const activeSpaces = await tx.query.spaces.findMany({
      columns: { id: true, name: true, details: true },
      where: isNull(spaces.archivedAt),
      orderBy: asc(spaces.name),
    });
    return {
      template: await tx.query.templates.findFirst({
        columns: { id: true, name: true, kind: true, sections: true, rules: true },
        where: eq(templates.id, id.data),
      }),
      activeSpaces,
      profile: await tx.query.profiles.findFirst({
        columns: { details: true, language: true, languageMix: true },
      }),
      // The files of each Space, uploads and Drive links, to send to the AI with the prompt.
      uploads:
        activeSpaces.length > 0
          ? await tx
              .select({
                id: items.id,
                title: items.title,
                filePath: items.filePath,
                driveId: items.driveId,
                content: items.content,
                spaceId: items.spaceId,
              })
              .from(items)
              .where(
                and(
                  eq(items.kind, "file"),
                  inArray(
                    items.spaceId,
                    activeSpaces.map(({ id }) => id),
                  ),
                ),
              )
              .orderBy(desc(items.createdAt))
          : [],
      // The user's own notes, to put in the prompt. Their text loads once one is ticked.
      notes: await tx
        .select({ id: items.id, title: items.title, spaceId: items.spaceId })
        .from(items)
        .where(
          and(
            eq(items.kind, "work"),
            sql`${items.content}->>'templateKind' = ${NOTE_KIND}`,
            or(
              isNull(items.spaceId),
              inArray(
                items.spaceId,
                activeSpaces.map(({ id }) => id),
              ),
            ),
          ),
        )
        .orderBy(desc(items.updatedAt)),
      set: setId
        ? await tx.query.studySets.findFirst({
            columns: { id: true, title: true, spaceId: true },
            where: eq(studySets.id, setId),
          })
        : undefined,
      // What is in the set and to be read, from any subject.
      inSet: setId
        ? await tx
            .select({
              id: items.id,
              title: items.title,
              spaceId: items.spaceId,
              filePath: items.filePath,
              driveId: items.driveId,
              content: items.content,
              isFile: sql<boolean>`${items.kind} = 'file'`,
            })
            .from(studySetItems)
            .innerJoin(items, eq(items.id, studySetItems.itemId))
            .where(
              and(
                eq(studySetItems.setId, setId),
                or(
                  eq(items.kind, "file"),
                  inArray(sql`${items.content}->>'templateKind'`, [...READ_KINDS]),
                ),
              ),
            )
            .orderBy(asc(studySetItems.position), asc(studySetItems.createdAt))
        : [],
    };
  });
  const [{ template, activeSpaces, profile, uploads, notes, set, inSet }, share] = await Promise.all([
    rows,
    ai.enabled ? readAiShare(ai) : null,
  ]);
  if (!template) notFound();

  const sections = readSections(template.kind, template.sections);
  const fromSettings = readDetails(profile?.details);
  // Saved details this template needs that have no value yet, by Space ("" for none).
  const missing = Object.fromEntries([
    ["", missingDetails(sections, mergeDetails(fromSettings))],
    ...activeSpaces.map(({ id, details }) => [
      id,
      missingDetails(sections, mergeDetails(fromSettings, readDetails(details))),
    ]),
  ]);

  return (
    <FillForm
      // New ticks when the set has other things in it.
      key={[template.id, set?.id, ...inSet.map(({ id }) => id)].join(" ")}
      set={
        set && {
          id: set.id,
          title: set.title,
          spaceId: set.spaceId,
          notes: inSet.filter(({ isFile }) => !isFile).map(({ id, title, spaceId }) => ({ id, title, spaceId })),
          files: inSet.filter(({ isFile }) => isFile).map(toSendFile),
        }
      }
      userId={user.id}
      language={{
        language: profile?.language ?? "en",
        languageMix: profile?.languageMix ?? null,
      }}
      template={{ ...template, sections }}
      starter={isStarter(template.kind)}
      guide={guideOf(template.kind)}
      headings={neededHeadings(sections, isStartingPart(template.kind))}
      spaces={activeSpaces.map(({ id, name }) => ({ id, name }))}
      missingDetails={missing}
      notes={notes}
      ai={share}
      files={Object.fromEntries(
        activeSpaces.map(({ id }) => [
          id,
          uploads
            .filter(({ spaceId }) => spaceId === id)
            .map(toSendFile),
        ]),
      )}
    />
  );
}

function toSendFile({
  id,
  title,
  filePath,
  driveId,
  content,
}: Pick<typeof items.$inferSelect, "id" | "title" | "filePath" | "driveId" | "content">): SendFile {
  if (!driveId) return { id, title, extension: extensionOf(filePath ?? "") ?? null };
  const type = readDriveType(content);
  return { id, title, extension: driveExtension(type), drive: { id: driveId, type } };
}

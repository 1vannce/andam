import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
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
import { items, spaces, templates } from "@/db/schema";
import { aiSettings } from "@/lib/ai";
import { startOfDay, usedToday } from "@/lib/ai/usage";
import { extensionOf } from "@/lib/files";
import { mergeDetails, missingDetails, readDetails } from "@/lib/saved-details";
import { requireUser } from "@/lib/session";
import { readSections } from "@/lib/template-sections";
import { FillForm } from "./fill-form";

export const metadata: Metadata = { title: "New prompt" };

// AI help waits up to 55 seconds for an answer (src/lib/ai/groq.ts).
export const maxDuration = 60;

type Props = PageProps<"/fill/[templateId]">;

export default function FillPage({ params }: Props) {
  return (
    <div className="space-y-4">
      {/* On a laptop, Home's list is beside this page. */}
      <div className="lg:hidden">
        <BackLink href="/">
          <Say k="fill.back" />
        </BackLink>
      </div>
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
        <Fill params={params} />
      </Suspense>
    </div>
  );
}

async function Fill({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).templateId);
  if (!id.success) notFound();

  const user = await requireUser();
  const ai = aiSettings();
  const { template, activeSpaces, profile, uploads, aiUsed } = await queryAsUser(async (tx) => {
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
      // The uploads of each Space, to send to the AI with the prompt.
      uploads:
        activeSpaces.length > 0
          ? await tx
              .select({
                id: items.id,
                title: items.title,
                filePath: items.filePath,
                spaceId: items.spaceId,
              })
              .from(items)
              .where(
                and(
                  eq(items.kind, "file"),
                  isNotNull(items.filePath),
                  inArray(
                    items.spaceId,
                    activeSpaces.map(({ id }) => id),
                  ),
                ),
              )
              .orderBy(desc(items.createdAt))
          : [],
      aiUsed: ai.enabled ? await usedToday(tx, user.id, startOfDay(ai.timeZone)) : 0,
    };
  });
  if (!template) notFound();

  const sections = readSections(template.kind, template.sections);
  const fromSettings = readDetails(profile?.details);
  // Saved details this template needs that have no value yet, by Space ("" for none).
  const missing = Object.fromEntries([
    ["", missingDetails(sections, fromSettings)],
    ...activeSpaces.map(({ id, details }) => [
      id,
      missingDetails(sections, mergeDetails(fromSettings, readDetails(details))),
    ]),
  ]);

  return (
    <FillForm
      key={template.id}
      userId={user.id}
      language={{
        language: profile?.language ?? "en",
        languageMix: profile?.languageMix ?? null,
      }}
      template={{ ...template, sections }}
      spaces={activeSpaces.map(({ id, name }) => ({ id, name }))}
      missingDetails={missing}
      ai={ai.enabled ? { left: Math.max(ai.limit - aiUsed, 0), limit: ai.limit } : null}
      files={Object.fromEntries(
        activeSpaces.map(({ id }) => [
          id,
          uploads.flatMap(({ spaceId, filePath, ...file }) =>
            spaceId === id && filePath
              ? [{ ...file, extension: extensionOf(filePath) ?? null }]
              : [],
          ),
        ]),
      )}
    />
  );
}

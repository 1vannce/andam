import { and, asc, desc, eq } from "drizzle-orm";
import { ArchiveIcon, NotePencilIcon, PencilSimpleIcon, StackIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { FoldCard } from "@/components/fold-card";
import { PageTitle } from "@/components/page-title";
import {
  ButtonBone,
  CardBones,
  SectionBones,
  Skeleton,
  TitleBones,
  WorkBones,
} from "@/components/skeleton";
import { Say } from "@/components/say";
import { SubjectChip } from "@/components/subject-chip";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { queryAsUser } from "@/db";
import { items, spaces, tasks, templates } from "@/db/schema";
import { readDetails } from "@/lib/saved-details";
import { requireUser } from "@/lib/session";
import { suggestedFormats } from "@/lib/subject-formats";
import { isReadable } from "@/lib/class-times";
import type { PlainKey } from "@/lib/text";
import { readSavedLabels } from "@/lib/saved-labels";
import { describeMeeting, readSchedule } from "@/lib/study-load";
import { cn } from "@/lib/utils";
import { FileRows } from "../../files/file-rows";
import { UploadFiles } from "../../files/upload-files";
import { WorkCards, listWork } from "../../items/work-cards";
import { SavedDetailsForm } from "../../settings/saved-details-form";
import { TaskList } from "../../tasks/task-list";
import { ColorPicker } from "./color-picker";
import { FormatLinks } from "./format-links";
import { ScheduleForm } from "./schedule-form";
import { SpaceActions } from "./space-actions";

export const metadata: Metadata = { title: "Subject" };

type Props = PageProps<"/spaces/[spaceId]">;

export default function SpacePage({ params }: Props) {
  return (
    <div className="space-y-4">
      <BackLink href="/spaces">
        <Say k="spaces.all" />
      </BackLink>
      <Suspense
        fallback={
          <Skeleton>
            <TitleBones />
            <ButtonBone className="w-40" />
            <SectionBones>
              <WorkBones count={3} />
            </SectionBones>
            <SectionBones>
              <ButtonBone className="w-40" />
            </SectionBones>
            <SectionBones>
              <ButtonBone />
              <CardBones count={2} />
            </SectionBones>
          </Skeleton>
        }
      >
        <Space params={params} />
      </Suspense>
    </div>
  );
}

async function Space({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).spaceId);
  if (!id.success) notFound();
  const spaceId = id.data;

  const user = await requireUser();
  const { allSpaces, work, files, spaceTasks, details, profile, formats } = await queryAsUser(async (tx) => ({
    allSpaces: await tx.query.spaces.findMany({
      columns: {
        id: true,
        name: true,
        archivedAt: true,
        details: true,
        color: true,
        schedule: true,
      },
      orderBy: asc(spaces.name),
    }),
    // This `where` takes the place of the one in `listWork`.
    work: await listWork(tx).where(and(eq(items.kind, "work"), eq(items.spaceId, spaceId))),
    files: await tx.query.items.findMany({
      columns: { id: true, title: true, driveId: true },
      where: and(eq(items.spaceId, spaceId), eq(items.kind, "file")),
      orderBy: desc(items.updatedAt),
    }),
    spaceTasks: await tx.query.tasks.findMany({
      columns: { id: true, title: true, spaceId: true, dueDate: true, status: true },
      where: eq(tasks.spaceId, spaceId),
    }),
    details: await readSavedLabels(tx),
    profile: await tx.query.profiles.findFirst({ columns: { details: true } }),
    formats: await tx.query.templates.findMany({
      columns: { id: true, name: true, kind: true },
      orderBy: asc(templates.name),
    }),
  }));
  const space = allSpaces.find(({ id }) => id === spaceId);
  if (!space) notFound();

  const { labels, usedIn } = details;
  const schedule = readSchedule(space.schedule);
  // Home sends the user here to fix these, so the card must not hide them.
  const unread = schedule.some((meeting) => !isReadable(meeting));
  const suggested = space.archivedAt ? [] : suggestedFormats(space.name, formats);
  return (
    <div key={spaceId} className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <SubjectChip name={space.name} color={space.color} />
          <div className="min-w-0 space-y-2 break-words">
            <PageTitle>{space.name}</PageTitle>
            {schedule.length > 0 && (
              <ul className="text-muted-foreground">
                {schedule.map((meeting, i) => (
                  <li key={i}>{describeMeeting(meeting)}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {space.archivedAt ? (
          <div className="flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-xl bg-muted p-4">
            <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
              <ArchiveIcon aria-hidden className="size-6 shrink-0" />
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">
                  <Say k="spaces.archivedTitle" />
                </p>
                <p className="text-muted-foreground">
                  <Say k="spaces.archivedText" />
                </p>
              </div>
            </div>
            <SpaceActions id={spaceId} name={space.name} archived />
          </div>
        ) : (
          <Link href={`/formats?space=${spaceId}`} className={cn(buttonVariants(), WRAPPING)}>
            <PencilSimpleIcon aria-hidden data-icon="inline-start" />
            <Say k="spaces.useFormat" />
          </Link>
        )}
      </div>
      {/* What the user works with first. How the subject is set up is in closed cards: on the
          right on a laptop, and under the rest on a phone. The page scrolls as one. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem] xl:gap-12">
        <div className="min-w-0 space-y-8">
          <Section title="nav.items">
            {work.length > 0 ? (
              <WorkCards rows={work.map((row) => ({ ...row, space: null }))} />
            ) : (
              <p className="text-muted-foreground">
                <Say k="spaces.noWork" />
              </p>
            )}
            <div className="flex flex-wrap gap-2 empty:hidden">
              {work.length > 1 && (
                <Link
                  href={`/items/download?space=${spaceId}`}
                  className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
                >
                  <StackIcon aria-hidden data-icon="inline-start" />
                  <Say k="together.link" />
                </Link>
              )}
              {!space.archivedAt && (
                <Link
                  href={`/items/new?space=${spaceId}`}
                  className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
                >
                  <NotePencilIcon aria-hidden data-icon="inline-start" />
                  <Say k="note.start" />
                </Link>
              )}
            </div>
          </Section>
          {suggested.length > 0 && (
            <Section title="spaces.formats">
              <FormatLinks userId={user.id} spaceId={spaceId} formats={suggested} />
            </Section>
          )}
          <Section title="spaces.files">
            {files.length > 0 && <FileRows files={files} />}
            <UploadFiles spaceId={spaceId} />
          </Section>
          <Section title="nav.tasks">
            <TaskList
              spaceId={spaceId}
              tasks={spaceTasks}
              spaces={allSpaces.map(({ id, name, archivedAt }) => ({
                id,
                name,
                archived: archivedAt !== null,
              }))}
            />
          </Section>
        </div>
        <div className="min-w-0 space-y-3">
          {!space.archivedAt && (
            <>
              <FoldCard
                title={<Say k="schedule.title" />}
                open={unread}
                value={
                  unread ? <Say k="schedule.unread" /> : schedule.length === 0 && <Say k="schedule.none" />
                }
              >
                <ScheduleForm key={spaceId} spaceId={spaceId} schedule={schedule} />
              </FoldCard>
              <FoldCard
                title={<Say k="color.title" />}
                value={<Say k={space.color ? `color.${space.color}` : "color.none"} />}
              >
                <ColorPicker spaceId={spaceId} color={space.color} />
              </FoldCard>
            </>
          )}
          {labels.length > 0 && (
            <FoldCard title={<Say k="details.title" />} value={<Say k="spaces.detailsText" />}>
              <SavedDetailsForm
                labels={labels}
                usedIn={usedIn}
                saved={readDetails(space.details)}
                spaceId={spaceId}
                fromSettings={readDetails(profile?.details)}
              />
            </FoldCard>
          )}
          {!space.archivedAt && (
            <FoldCard title={<Say k="spaces.renameOrArchive" />}>
              <SpaceActions id={spaceId} name={space.name} archived={false} />
            </FoldCard>
          )}
        </div>
      </div>
    </div>
  );
}

const Section = ({ title, children }: { title: PlainKey; children: ReactNode }) => (
  <section className="space-y-4">
    <h2 className="text-xl font-semibold">
      <Say k={title} />
    </h2>
    {children}
  </section>
);

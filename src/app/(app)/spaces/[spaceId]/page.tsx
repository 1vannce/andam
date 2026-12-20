import { asc, desc, eq } from "drizzle-orm";
import { StackIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { PageTitle } from "@/components/page-title";
import {
  ButtonBone,
  RowBones,
  SectionBones,
  Skeleton,
  TitleBones,
} from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { items, spaces, tasks } from "@/db/schema";
import { readDetails } from "@/lib/saved-details";
import type { PlainKey } from "@/lib/text";
import { readSavedLabels } from "@/lib/saved-labels";
import { describeMeeting, readSchedule } from "@/lib/study-load";
import { STRIPE } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";
import { FileRows } from "../../files/file-rows";
import { UploadFiles } from "../../files/upload-files";
import { WorkRows } from "../../items/work-rows";
import { SavedDetailsForm } from "../../settings/saved-details-form";
import { TaskList } from "../../tasks/task-list";
import { ColorPicker } from "./color-picker";
import { ScheduleForm } from "./schedule-form";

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
            <SectionBones>
              <RowBones count={3} />
            </SectionBones>
            <SectionBones>
              <ButtonBone className="w-40" />
            </SectionBones>
            <SectionBones>
              <ButtonBone />
              <RowBones count={2} sub end />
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

  const { allSpaces, saved, spaceTasks, details, profile } = await queryAsUser(async (tx) => ({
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
    saved: await tx.query.items.findMany({
      columns: { id: true, title: true, kind: true },
      where: eq(items.spaceId, spaceId),
      orderBy: desc(items.updatedAt),
    }),
    spaceTasks: await tx.query.tasks.findMany({
      columns: { id: true, title: true, spaceId: true, dueDate: true, status: true },
      where: eq(tasks.spaceId, spaceId),
    }),
    details: await readSavedLabels(tx),
    profile: await tx.query.profiles.findFirst({ columns: { details: true } }),
  }));
  const space = allSpaces.find(({ id }) => id === spaceId);
  if (!space) notFound();

  const { labels, usedIn } = details;
  const schedule = readSchedule(space.schedule);
  const work = saved.filter(({ kind }) => kind === "work");
  const files = saved.filter(({ kind }) => kind === "file");
  return (
    <div key={spaceId} className="space-y-8">
      <div
        className={cn(
          "space-y-2 break-words",
          space.color && ["border-l-4 pl-3", STRIPE[space.color]],
        )}
      >
        <PageTitle>{space.name}</PageTitle>
        {schedule.length > 0 && (
          <ul className="text-muted-foreground">
            {schedule.map((meeting, i) => (
              <li key={i}>{describeMeeting(meeting)}</li>
            ))}
          </ul>
        )}
        {space.archivedAt && (
          <p className="text-muted-foreground">
            <Say k="common.archived" />
          </p>
        )}
      </div>
      <Section title="nav.items">
        {work.length > 0 ? (
          <>
            <WorkRows rows={work} />
            {work.length > 1 && (
              <Link
                href={`/spaces/${spaceId}/together`}
                className="inline-flex min-h-12 items-center gap-2 font-semibold underline underline-offset-4"
              >
                <StackIcon aria-hidden className="size-5" />
                <Say k="together.link" />
              </Link>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            <Say k="spaces.noWork" />
          </p>
        )}
      </Section>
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
      {!space.archivedAt && (
        <>
          <Section title="schedule.title">
            <ScheduleForm key={spaceId} spaceId={spaceId} schedule={schedule} />
          </Section>
          <Section title="color.title">
            <ColorPicker spaceId={spaceId} color={space.color} />
          </Section>
        </>
      )}
      {labels.length > 0 && (
        <Section title="details.title">
          <p className="text-muted-foreground">
            <Say k="spaces.detailsText" />
          </p>
          <SavedDetailsForm
            labels={labels}
            usedIn={usedIn}
            saved={readDetails(space.details)}
            spaceId={spaceId}
            fromSettings={readDetails(profile?.details)}
          />
        </Section>
      )}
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

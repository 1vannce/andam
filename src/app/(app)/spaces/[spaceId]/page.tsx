import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { Loading, PageTitle } from "@/components/page-title";
import { queryAsUser } from "@/db";
import { items, spaces, tasks } from "@/db/schema";
import { FileRows } from "../../files/file-rows";
import { UploadFiles } from "../../files/upload-files";
import { WorkRows } from "../../items/work-rows";
import { TaskList } from "../../tasks/task-list";

export const metadata: Metadata = { title: "Space" };

type Props = PageProps<"/spaces/[spaceId]">;

export default function SpacePage({ params }: Props) {
  return (
    <div className="space-y-4">
      <BackLink href="/spaces">All Spaces</BackLink>
      <Suspense fallback={<Loading />}>
        <Space params={params} />
      </Suspense>
    </div>
  );
}

async function Space({ params }: Pick<Props, "params">) {
  const id = z.uuid().safeParse((await params).spaceId);
  if (!id.success) notFound();
  const spaceId = id.data;

  const { allSpaces, saved, spaceTasks } = await queryAsUser(async (tx) => ({
    allSpaces: await tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true },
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
  }));
  const space = allSpaces.find(({ id }) => id === spaceId);
  if (!space) notFound();

  const work = saved.filter(({ kind }) => kind === "work");
  const files = saved.filter(({ kind }) => kind === "file");
  return (
    <div key={spaceId} className="space-y-10">
      <div className="space-y-2 break-words">
        <PageTitle>{space.name}</PageTitle>
        {space.archivedAt && <p className="text-muted-foreground">Archived</p>}
      </div>
      <Section title="Saved work">
        {work.length > 0 ? (
          <WorkRows rows={work} />
        ) : (
          <p className="text-muted-foreground">
            None yet. Pick this Space when you fill in a template, then save the answer.
          </p>
        )}
      </Section>
      <Section title="Files">
        {files.length > 0 && <FileRows files={files} />}
        <UploadFiles spaceId={spaceId} />
      </Section>
      <Section title="Tasks">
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
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-4">
    <h2 className="text-xl font-semibold">{title}</h2>
    {children}
  </section>
);

import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { TaskList } from "./task-list";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <div className="space-y-8">
      <PageTitle>
        <Say k="nav.tasks" />
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Tasks />
      </Suspense>
    </div>
  );
}

async function Tasks() {
  const { tasks, allSpaces } = await queryAsUser(async (tx) => ({
    tasks: await tx.query.tasks.findMany({
      columns: { id: true, title: true, spaceId: true, dueDate: true, status: true },
    }),
    allSpaces: await tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true },
      orderBy: asc(spaces.name),
    }),
  }));
  return (
    <TaskList
      beside
      tasks={tasks}
      spaces={allSpaces.map(({ id, name, archivedAt }) => ({
        id,
        name,
        archived: archivedAt !== null,
      }))}
    />
  );
}

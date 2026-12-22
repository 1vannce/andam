import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { ButtonBone, CardBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { queryAsUser } from "@/db";
import { spaces } from "@/db/schema";
import { Tour } from "../tour";
import { TaskList } from "./task-list";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <div className="space-y-8">
      <PageTitle>
        <Say k="nav.tasks" />
      </PageTitle>
      <Suspense
        fallback={
          <Skeleton className="lg:mr-[26rem]">
            <ButtonBone />
            <CardBones />
          </Skeleton>
        }
      >
        <Tasks />
      </Suspense>
      <Tour page="tasks" />
    </div>
  );
}

async function Tasks() {
  const { tasks, allSpaces } = await queryAsUser(async (tx) => ({
    tasks: await tx.query.tasks.findMany({
      columns: { id: true, title: true, spaceId: true, dueDate: true, status: true },
    }),
    allSpaces: await tx.query.spaces.findMany({
      columns: { id: true, name: true, archivedAt: true, color: true },
      orderBy: asc(spaces.name),
    }),
  }));
  return (
    <TaskList
      beside
      tasks={tasks}
      spaces={allSpaces.map(({ id, name, archivedAt, color }) => ({
        id,
        name,
        archived: archivedAt !== null,
        color,
      }))}
    />
  );
}

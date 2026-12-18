"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { useState, useSyncExternalStore } from "react";
import { EmptyState } from "@/components/empty-state";
import { Say } from "@/components/say";
import type { SpaceChoice } from "@/components/space-select";
import { Button } from "@/components/ui/button";
import { localDate, sortTasks, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { addTask } from "./actions";
import { TaskForm } from "./task-form";
import { BESIDE, TaskRow } from "./task-row";

// Looks again when the app comes back to the screen, since a phone can keep it
// open past midnight. The server leaves it unknown: its day may not be the user's.
function useToday(): string | undefined {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      return () => document.removeEventListener("visibilitychange", onChange);
    },
    () => localDate(),
    () => undefined,
  );
}

// `spaceId` is the Space whose page this is on. New tasks start in it.
// `beside` opens the form next to the list on a laptop, where there is room.
export function TaskList({
  tasks,
  spaces,
  spaceId = null,
  beside = false,
}: {
  tasks: Task[];
  spaces: SpaceChoice[];
  spaceId?: string | null;
  beside?: boolean;
}) {
  // The one open form: "new", or the ID of the task being edited.
  const [open, setOpen] = useState<string>();
  const close = () => setOpen(undefined);
  const today = useToday();

  const sorted = sortTasks(tasks);
  const unfinished = sorted.filter((task) => task.status !== "done");
  const done = sorted.filter((task) => task.status === "done");

  const rows = (list: Task[]) => (
    <ul className="divide-y divide-border border-y border-border">
      {list.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          spaces={spaces}
          today={today}
          showSpace={spaceId === null}
          beside={beside}
          editing={open === task.id}
          onEdit={() => setOpen(task.id)}
          onClose={close}
        />
      ))}
    </ul>
  );
  const adding = open === "new";
  const addButton = (
    // While a form is open, its Save is the main button.
    <Button variant={open ? "outline" : "default"} onClick={() => setOpen("new")}>
      <PlusIcon aria-hidden data-icon="inline-start" />
      <Say k="tasks.add" />
    </Button>
  );

  return (
    <div className={cn("space-y-8", beside && "lg:mr-[26rem]")}>
      <div className="relative">
        <div className={cn(adding && (beside ? "max-lg:hidden" : "hidden"))}>
          {tasks.length === 0 ? (
            <EmptyState
              // A subject's page sees only its own tasks, so it cannot say there are none.
              title={<Say k={spaceId ? "tasks.emptySubject" : "tasks.empty"} />}
              example={<Say k={spaceId ? "tasks.emptySubjectText" : "tasks.emptyText"} />}
            >
              {addButton}
            </EmptyState>
          ) : (
            addButton
          )}
        </div>
        {adding && (
          <div className={cn(beside && BESIDE)}>
            <TaskForm
              task={{ title: "", dueDate: null, spaceId }}
              spaces={spaces}
              saveLabel="tasks.add"
              action={addTask}
              onClose={close}
            />
          </div>
        )}
      </div>
      {unfinished.length > 0 && rows(unfinished)}
      {unfinished.length === 0 && done.length > 0 && (
        <p className="text-base text-muted-foreground">
          <Say k="tasks.allDone" />
        </p>
      )}
      {done.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded-lg py-3 font-semibold text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <Say k="tasks.doneCount" args={[done.length]} />
          </summary>
          {rows(done)}
        </details>
      )}
    </div>
  );
}

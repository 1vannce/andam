"use client";

import { PlusIcon } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { localDate, sortTasks, type Task } from "@/lib/tasks";
import { addTask } from "./actions";
import { TaskForm, type SpaceChoice } from "./task-form";
import { TaskRow } from "./task-row";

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

export function TaskList({
  tasks,
  spaces,
}: {
  tasks: Task[];
  spaces: SpaceChoice[];
}) {
  const [adding, setAdding] = useState(false);
  const today = useToday();

  const sorted = sortTasks(tasks);
  const open = sorted.filter((task) => task.status !== "done");
  const done = sorted.filter((task) => task.status === "done");

  const rows = (list: Task[]) => (
    <ul className="divide-y divide-border border-y border-border">
      {list.map((task) => (
        <TaskRow key={task.id} task={task} spaces={spaces} today={today} />
      ))}
    </ul>
  );
  const addButton = (
    <Button onClick={() => setAdding(true)}>
      <PlusIcon aria-hidden data-icon="inline-start" />
      Add task
    </Button>
  );

  return (
    <>
      {adding ? (
        <TaskForm
          spaces={spaces}
          saveLabel="Add task"
          action={addTask}
          onClose={() => setAdding(false)}
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="Wala pa. No tasks yet"
          example="Example: Finish the lab worksheet, due Friday."
        >
          {addButton}
        </EmptyState>
      ) : (
        addButton
      )}
      {open.length > 0 && rows(open)}
      {open.length === 0 && done.length > 0 && (
        <p className="text-lg text-muted-foreground">Everything is done.</p>
      )}
      {done.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded-lg py-2.5 font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            Done ({done.length})
          </summary>
          {rows(done)}
        </details>
      )}
    </>
  );
}

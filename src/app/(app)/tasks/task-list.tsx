"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { useState, useSyncExternalStore } from "react";
import { EmptyState } from "@/components/empty-state";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/day";
import { filterTasks, sortTasks, TASK_FILTERS, type Task, type TaskFilter } from "@/lib/tasks";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { addTask } from "./actions";
import { TaskForm } from "./task-form";
import { BESIDE, TaskRow, type TaskSpace } from "./task-row";

// Looks again when the app comes back to the screen, since a phone can keep it
// open past midnight. The server leaves it unknown: its day may not be the user's.
function useToday(): string | undefined {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      return () => document.removeEventListener("visibilitychange", onChange);
    },
    () => today(),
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
  spaces: TaskSpace[];
  spaceId?: string | null;
  beside?: boolean;
}) {
  // The one open form: "new", or the ID of the task being edited.
  const [open, setOpen] = useState<string>();
  const t = useText();
  const close = () => setOpen(undefined);
  const today = useToday();
  const [filter, setFilter] = useState<TaskFilter>("all");

  const sorted = sortTasks(tasks);
  const unfinished = sorted.filter((task) => task.status !== "done");
  const shown = today ? filterTasks(unfinished, filter, today) : unfinished;
  const done = sorted.filter((task) => task.status === "done");

  const rows = (list: Task[]) => (
    <ul className="space-y-3">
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
    <Button
      variant={open ? "outline" : "default"}
      onClick={() => {
        // A new task must show in the list, whatever its date.
        setFilter("all");
        setOpen("new");
      }}
    >
      <PlusIcon aria-hidden data-icon="inline-start" />
      <Say k="tasks.add" />
    </Button>
  );

  return (
    <div className={cn("space-y-8", beside && "lg:mr-[26rem]")}>
      {/* The page tour points at these on the Tasks page only. */}
      <div data-tour={beside ? "tasks-add" : undefined} className="relative">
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
      {unfinished.length > 0 && (
        <div data-tour={beside ? "tasks-list" : undefined} className="space-y-4">
          {/* Only on the Tasks page: a subject's own list is short. */}
          {beside && (
            <div role="group" aria-label={t("tasks.show")} className="flex flex-wrap gap-2">
              {TASK_FILTERS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className="min-h-12 rounded-lg border border-border bg-card px-4 font-semibold text-muted-foreground outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-foreground forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]"
                >
                  <Say k={`tasks.filter.${value}`} />
                </button>
              ))}
            </div>
          )}
          {shown.length > 0 ? (
            rows(shown)
          ) : (
            <p className="text-muted-foreground">
              <Say k="tasks.noneShown" />
            </p>
          )}
        </div>
      )}
      {unfinished.length === 0 && done.length > 0 && (
        <p className="text-base text-muted-foreground">
          <Say k="tasks.allDone" />
        </p>
      )}
      {done.length > 0 && (
        <details>
          <summary className="mb-3 cursor-pointer rounded-lg py-3 font-semibold text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <Say k="tasks.doneCount" args={[done.length]} />
          </summary>
          {rows(done)}
        </details>
      )}
    </div>
  );
}

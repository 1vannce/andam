"use client";

import { useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  STATUS_NAMES,
  formatDay,
  isOverdue,
  type Task,
  type TaskStatus,
} from "@/lib/tasks";
import { useSave } from "@/lib/use-save";
import { deleteTask, editTask, setTaskStatus } from "./actions";
import { TaskForm, type SpaceChoice } from "./task-form";

export function TaskRow({
  task,
  spaces,
  today,
}: {
  task: Task;
  spaces: SpaceChoice[];
  today?: string;
}) {
  const [editing, setEditing] = useState(false);
  const { pending, error, save } = useSave();

  if (editing) {
    return (
      <li className="py-3">
        <TaskForm
          task={task}
          spaces={spaces}
          saveLabel="Save"
          action={(fields) => editTask({ ...fields, id: task.id })}
          onClose={() => setEditing(false)}
        >
          <DeleteButton id={task.id} />
        </TaskForm>
      </li>
    );
  }

  const space = spaces.find(({ id }) => id === task.spaceId);
  const overdue = today !== undefined && isOverdue(task, today);
  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-lg leading-snug font-medium break-words">{task.title}</p>
          <p className="flex flex-wrap gap-x-3 text-muted-foreground">
            {task.dueDate && (
              <span className={overdue ? "font-semibold text-destructive" : undefined}>
                {overdue ? "Overdue: " : task.dueDate === today ? "Today: " : "Due "}
                {formatDay(task.dueDate, today)}
              </span>
            )}
            {space && <span className="min-w-0 break-words">{space.name}</span>}
          </p>
        </div>
        <div className="flex items-center">
          <NativeSelect
            aria-label={`Status of ${task.title}`}
            className="w-28 rounded-lg bg-card"
            value={task.status}
            disabled={pending}
            onChange={(event) => {
              const status = event.target.value as TaskStatus;
              save(() => setTaskStatus({ id: task.id, status }));
            }}
          >
            {Object.entries(STATUS_NAMES).map(([status, name]) => (
              <NativeSelectOption key={status} value={status}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button
            variant="ghost"
            className="px-3"
            aria-label={`Edit ${task.title}`}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

// Asks once more, since a deleted task cannot come back.
function DeleteButton({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  // Leaving the page is a no.
  useLayoutEffect(() => () => setAsking(false), []);
  const { pending, error, save } = useSave();
  return (
    <>
      <Button
        variant="destructive"
        className="sm:ml-auto"
        disabled={pending}
        onClick={() => (asking ? save(() => deleteTask({ id })) : setAsking(true))}
      >
        {pending ? "Deleting..." : asking ? "Yes, delete it" : "Delete"}
      </Button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

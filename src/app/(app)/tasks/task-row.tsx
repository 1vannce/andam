"use client";

import { DeleteButton } from "@/components/delete-button";
import { ErrorText } from "@/components/error-text";
import type { SpaceChoice } from "@/components/space-select";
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
import { cn } from "@/lib/utils";
import { deleteTask, editTask, setTaskStatus } from "./actions";
import { TaskForm } from "./task-form";

// On a laptop, the open form sits to the right of what it belongs to.
export const BESIDE = "lg:absolute lg:top-0 lg:left-full lg:z-10 lg:ml-8 lg:w-96";

export function TaskRow({
  task,
  spaces,
  today,
  showSpace,
  beside,
  editing,
  onEdit,
  onClose,
}: {
  task: Task;
  spaces: SpaceChoice[];
  today?: string;
  showSpace: boolean;
  beside: boolean;
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const { pending, error, save } = useSave();

  const space = showSpace && spaces.find(({ id }) => id === task.spaceId);
  const overdue = today !== undefined && isOverdue(task, today);
  return (
    <li className="relative py-3">
      <div className={cn("space-y-2", editing && (beside ? "max-lg:hidden" : "hidden"))}>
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
              aria-expanded={beside ? editing : undefined}
              onClick={onEdit}
            >
              Edit
            </Button>
          </div>
        </div>
        <ErrorText>{error}</ErrorText>
      </div>
      {editing && (
        <div className={cn(beside && BESIDE)}>
          <TaskForm
            task={task}
            spaces={spaces}
            saveLabel="Save"
            action={(fields) => editTask({ ...fields, id: task.id })}
            onClose={onClose}
          >
            <DeleteButton
              className="sm:ml-auto lg:ml-0"
              action={() => deleteTask({ id: task.id })}
            />
          </TaskForm>
        </div>
      )}
    </li>
  );
}

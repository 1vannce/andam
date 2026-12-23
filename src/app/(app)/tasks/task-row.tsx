"use client";

import { useOptimistic } from "react";
import { DeleteButton } from "@/components/delete-button";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import type { SpaceChoice } from "@/components/space-select";
import { TickBox } from "@/components/tick-box";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TASK_STATUSES } from "@/lib/choices";
import { DOT, type SubjectColor } from "@/lib/subject-colors";
import { isOverdue, type Task, type TaskStatus } from "@/lib/tasks";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import { deleteTask, editTask, setTaskStatus } from "./actions";
import { TaskForm } from "./task-form";

// `color` is only needed where the rows name their subject.
export type TaskSpace = SpaceChoice & { color?: SubjectColor | null };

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
  spaces: TaskSpace[];
  today?: string;
  showSpace: boolean;
  beside: boolean;
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const { pending, error, save } = useSave();
  const t = useText();
  // Shown at once, before the server has saved it.
  const [status, showStatus] = useOptimistic(task.status);
  const changeStatus = (next: TaskStatus) =>
    save(() => {
      showStatus(next);
      return setTaskStatus({ id: task.id, status: next });
    });
  const done = status === "done";

  const space = showSpace && spaces.find(({ id }) => id === task.spaceId);
  const overdue = today !== undefined && isOverdue(task, today);
  return (
    <li className="relative rounded-xl border-2 border-border bg-card p-3">
      <div className={cn("space-y-2", editing && (beside ? "max-lg:hidden" : "hidden"))}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {/* The whole row is the tap area for the tick box, not only the box. */}
          <label className="flex min-h-12 min-w-0 flex-1 basis-48 cursor-pointer items-start gap-3">
            <TickBox
              className="mt-1"
              checked={done}
              onChange={(event) => changeStatus(event.target.checked ? "done" : "todo")}
            />
            <span className="min-w-0">
              <span
                className={cn(
                  "block text-xl leading-snug font-semibold break-words",
                  done && "text-muted-foreground line-through",
                )}
              >
                {task.title}
              </span>
              <span className="flex flex-wrap gap-x-3 text-muted-foreground">
                {task.dueDate && (
                  <span className={overdue ? "font-semibold text-destructive" : undefined}>
                    <Say
                      k={
                        overdue
                          ? "tasks.overdue"
                          : task.dueDate === today
                            ? "tasks.today"
                            : "tasks.due"
                      }
                      args={[task.dueDate, today]}
                    />
                  </span>
                )}
                {space && (
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span
                      aria-hidden
                      className={cn(
                        "size-3 shrink-0 rounded-full forced-colors:border",
                        space.color ? DOT[space.color] : "bg-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 break-words">{space.name}</span>
                  </span>
                )}
              </span>
            </span>
          </label>
          {/* Under the title on a phone, so lined up with it and not with the box. */}
          <div className="flex items-center max-sm:pl-8">
            <NativeSelect
              aria-label={t("tasks.statusOf", task.title)}
              className="w-28 rounded-lg bg-card"
              value={status}
              disabled={pending}
              onChange={(event) => changeStatus(event.target.value as TaskStatus)}
            >
              {TASK_STATUSES.map((status) => (
                <NativeSelectOption key={status} value={status}>
                  {t(`status.${status}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button
              variant="ghost"
              className="px-3"
              data-edit={task.id}
              aria-label={t("tasks.editNamed", task.title)}
              aria-expanded={beside ? editing : undefined}
              onClick={onEdit}
            >
              <Say k="tasks.edit" />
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
            saveLabel="common.save"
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

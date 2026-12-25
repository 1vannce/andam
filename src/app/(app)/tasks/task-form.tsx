"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { SpaceSelect, type SpaceChoice } from "@/components/space-select";
import { Button, WRAPPING } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ChangeResult } from "@/lib/change-as-user";
import { TASK_STATUSES } from "@/lib/choices";
import { taskFromText } from "@/lib/task-from-text";
import type { TaskStatus } from "@/lib/tasks";
import type { PlainKey } from "@/lib/text";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";
import type { TaskFields } from "./actions";

// Edits `task`, or adds one that starts as `task`. `children` holds extra buttons.
export function TaskForm({
  task,
  spaces,
  saveLabel,
  action,
  onClose,
  suggestFrom,
  children,
}: {
  // A new task has no status to pick: it starts as "To do".
  task: TaskFields;
  spaces: SpaceChoice[];
  saveLabel: PlainKey;
  action: (fields: TaskFields) => Promise<ChangeResult>;
  onClose: () => void;
  // For a new task, today: a day or a subject typed in the title can then be used with a tap.
  suggestFrom?: string;
  children?: ReactNode;
}) {
  const [title, setTitle] = useState(task.title);
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [spaceId, setSpaceId] = useState(task.spaceId);
  // Sent only when it was changed here, so a tick made while this is open stays.
  const [status, setStatus] = useState<TaskStatus>();
  const { pending, error, save } = useSave();
  const t = useText();
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  // Only for what is not picked yet, so nothing is replaced.
  const found =
    suggestFrom &&
    taskFromText(
      title,
      dueDate ? undefined : suggestFrom,
      spaceId ? [] : spaces.filter(({ archived }) => !archived),
    );

  return (
    <form
      className="space-y-4 rounded-xl bg-muted p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = {
          title,
          dueDate: dueDate || null,
          spaceId,
          status,
        };
        save(() => action(fields), { onSaved: onClose });
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-semibold">
          <Say k="tasks.task" />
        </label>
        <Input
          ref={titleRef}
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
          autoFocus
          autoComplete="off"
          className="bg-card"
        />
        {found && (
          <Button
            variant="outline"
            className={cn(WRAPPING, "text-left")}
            onClick={() => {
              setTitle(found.title);
              if (found.dueDate) setDueDate(found.dueDate);
              if (found.spaceId) setSpaceId(found.spaceId);
              // This button goes away, so the focus goes back to the title.
              titleRef.current?.focus();
            }}
          >
            <Say
              k="tasks.useFound"
              args={[
                found.title,
                found.dueDate,
                spaces.find(({ id }) => id === found.spaceId)?.name,
                suggestFrom,
              ]}
            />
          </Button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <label htmlFor={`${id}-due`} className="block font-semibold">
            <Say k="tasks.dueOptional" />
          </label>
          <Input
            id={`${id}-due`}
            type="date"
            max="9999-12-31"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="appearance-none bg-card"
          />
        </div>
        <SpaceSelect
          spaces={spaces}
          value={spaceId}
          keep={task.spaceId}
          onChange={setSpaceId}
        />
        {task.status && (
          <div className="min-w-0 space-y-2">
            <label htmlFor={`${id}-status`} className="block font-semibold">
              <Say k="tasks.status" />
            </label>
            <NativeSelect
              id={`${id}-status`}
              className="w-full rounded-lg bg-card"
              value={status ?? task.status}
              onChange={(event) => setStatus(event.target.value as TaskStatus)}
            >
              {TASK_STATUSES.map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {t(`status.${value}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          <Say k={pending ? "common.saving" : saveLabel} />
        </Button>
        <Button variant="ghost" onClick={onClose}>
          <Say k="common.cancel" />
        </Button>
        {children}
      </div>
    </form>
  );
}

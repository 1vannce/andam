"use client";

import { useId, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { SpaceSelect, type SpaceChoice } from "@/components/space-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChangeResult } from "@/lib/change-as-user";
import type { PlainKey } from "@/lib/text";
import { useSave } from "@/lib/use-save";
import type { TaskFields } from "./actions";

// Edits `task`, or adds one that starts as `task`. `children` holds extra buttons.
export function TaskForm({
  task,
  spaces,
  saveLabel,
  action,
  onClose,
  children,
}: {
  task: TaskFields;
  spaces: SpaceChoice[];
  saveLabel: PlainKey;
  action: (fields: TaskFields) => Promise<ChangeResult>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [title, setTitle] = useState(task.title);
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [spaceId, setSpaceId] = useState(task.spaceId);
  const { pending, error, save } = useSave();
  const id = useId();

  return (
    <form
      className="space-y-4 rounded-2xl bg-muted p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = {
          title,
          dueDate: dueDate || null,
          spaceId,
        };
        save(() => action(fields), { onSaved: onClose });
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-medium">
          <Say k="tasks.task" />
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
          autoFocus
          autoComplete="off"
          className="bg-card"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <label htmlFor={`${id}-due`} className="block font-medium">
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

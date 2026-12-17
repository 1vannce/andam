"use client";

import { useId, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ChangeResult } from "@/lib/change-as-user";
import { useSave } from "@/lib/use-save";
import type { TaskFields } from "./actions";

export type SpaceChoice = { id: string; name: string; archived: boolean };

const EMPTY: TaskFields = { title: "", dueDate: null, spaceId: null };

// Adds a task, or edits `task`. `children` holds extra buttons.
export function TaskForm({
  task = EMPTY,
  spaces,
  saveLabel,
  action,
  onClose,
  children,
}: {
  task?: TaskFields;
  spaces: SpaceChoice[];
  saveLabel: string;
  action: (fields: TaskFields) => Promise<ChangeResult>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [title, setTitle] = useState(task.title);
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [spaceId, setSpaceId] = useState(task.spaceId ?? "");
  const { pending, error, save } = useSave();
  const id = useId();

  // An archived Space is offered only to a task that is already in it.
  const choices = spaces.filter(
    (space) => !space.archived || space.id === task.spaceId,
  );

  return (
    <form
      className="space-y-4 rounded-2xl bg-muted p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = {
          title,
          dueDate: dueDate || null,
          spaceId: spaceId || null,
        };
        save(() => action(fields), { onSaved: onClose });
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-title`} className="block font-medium">
          Task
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
            Due date (optional)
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
        {choices.length > 0 && (
          <div className="min-w-0 space-y-2">
            <label htmlFor={`${id}-space`} className="block font-medium">
              Space (optional)
            </label>
            <NativeSelect
              id={`${id}-space`}
              className="w-full rounded-lg bg-card"
              value={spaceId}
              onChange={(event) => setSpaceId(event.target.value)}
            >
              <NativeSelectOption value="">No Space</NativeSelectOption>
              {choices.map((space) => (
                <NativeSelectOption key={space.id} value={space.id}>
                  {space.name}
                  {space.archived ? " (archived)" : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : saveLabel}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        {children}
      </div>
    </form>
  );
}

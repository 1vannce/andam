"use client";

import { useId } from "react";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

export type SpaceChoice = { id: string; name: string; archived: boolean };

// Picks a Space or none. An archived one is offered only when it is `keep`.
// Shows nothing when there is no Space to pick.
export function SpaceSelect({
  spaces,
  value,
  keep,
  onChange,
  className,
}: {
  spaces: SpaceChoice[];
  value: string | null;
  keep?: string | null;
  onChange: (id: string | null) => void;
  className?: string;
}) {
  const id = useId();
  const choices = spaces.filter((space) => !space.archived || space.id === keep);
  if (choices.length === 0) return null;
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block font-medium">
        Space (optional)
      </label>
      <NativeSelect
        id={id}
        className={cn("w-full rounded-lg bg-card", className)}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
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
  );
}

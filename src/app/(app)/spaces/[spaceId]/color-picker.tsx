"use client";

import { useId } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { DOT, SUBJECT_COLORS, type SubjectColor } from "@/lib/subject-colors";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { setSpaceColor } from "../actions";

// Picks the subject's color. It saves as soon as one is picked.
export function ColorPicker({ spaceId, color }: { spaceId: string; color: SubjectColor | null }) {
  const { pending, error, save } = useSave();
  const id = useId();
  const pick = (next: SubjectColor | null) =>
    save(() => setSpaceColor({ id: spaceId, color: next }));
  return (
    <fieldset className="space-y-3" disabled={pending}>
      <legend className="sr-only">
        <Say k="color.title" />
      </legend>
      <div className="flex flex-wrap gap-2">
        {SUBJECT_COLORS.map((value) => (
          <label
            key={value}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 has-checked:border-foreground has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring"
          >
            <input
              type="radio"
              name={id}
              value={value}
              checked={color === value}
              onChange={() => pick(value)}
              className="sr-only"
            />
            <span aria-hidden className={cn("size-4 shrink-0 rounded-full", DOT[value])} />
            <Say k={`color.${value}`} />
          </label>
        ))}
        <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 has-checked:border-foreground has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring">
          <input
            type="radio"
            name={id}
            value=""
            checked={color === null}
            onChange={() => pick(null)}
            className="sr-only"
          />
          <span
            aria-hidden
            className="size-4 shrink-0 rounded-full border-2 border-dashed border-muted-foreground"
          />
          <Say k="color.none" />
        </label>
      </div>
      <ErrorText>{error}</ErrorText>
    </fieldset>
  );
}

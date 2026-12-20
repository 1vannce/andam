"use client";

import { useId, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { DOT, SUBJECT_COLORS, type SubjectColor } from "@/lib/subject-colors";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { setSpaceColor } from "../actions";

const CHOICE =
  "flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 outline-offset-2 outline-ring has-checked:border-foreground has-checked:ring-2 has-checked:ring-foreground has-focus-visible:outline-3";

// Picks the subject's color. It shows at once and saves in the background, as the
// look picker in Settings does, so arrow keys move through the choices freely.
export function ColorPicker({ spaceId, color }: { spaceId: string; color: SubjectColor | null }) {
  const [shown, setShown] = useState(color);
  const lastSaved = useRef(color);
  const lastPick = useRef(color);
  const { error, save } = useSave();
  const id = useId();

  function pick(next: SubjectColor | null) {
    lastPick.current = next;
    setShown(next);
    save(() => setSpaceColor({ id: spaceId, color: next }), {
      onSaved: () => {
        lastSaved.current = next;
      },
      // Go back to the saved color, unless a newer pick is on its way.
      onFailed: () => {
        setTimeout(() => {
          if (lastPick.current === next) setShown(lastSaved.current);
        });
      },
    });
  }

  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">
        <Say k="color.title" />
      </legend>
      <div className="flex flex-wrap gap-2">
        {SUBJECT_COLORS.map((value) => (
          <label key={value} className={CHOICE}>
            <input
              type="radio"
              name={id}
              value={value}
              checked={shown === value}
              onChange={() => pick(value)}
              className="sr-only"
            />
            <span
              aria-hidden
              className={cn("size-4 shrink-0 rounded-full ring-1 ring-foreground/20", DOT[value])}
            />
            <Say k={`color.${value}`} />
          </label>
        ))}
        <label className={CHOICE}>
          <input
            type="radio"
            name={id}
            value=""
            checked={shown === null}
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

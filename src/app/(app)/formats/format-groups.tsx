"use client";

import { type ReactNode, useLayoutEffect, useState } from "react";
import { Say } from "@/components/say";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";

// The groups of formats, with buttons above them to show only one. `list` is the group as
// drawn on the server. With one group there is nothing to pick, so no buttons.
export function FormatGroups({
  groups,
}: {
  groups: { id: string; title: PlainKey; list: ReactNode }[];
}) {
  const [picked, setPicked] = useState<string>();
  const t = useText();
  // Next.js keeps this page in memory after leaving it. Coming back shows every group, so a
  // format made since is not hidden.
  useLayoutEffect(() => () => setPicked(undefined), []);
  // All of them again if the picked group is gone, such as after its last format is deleted.
  const only = groups.find(({ id }) => id === picked);

  return (
    <div className="space-y-8">
      {groups.length > 1 && (
        <div role="group" aria-label={t("tasks.show")} className="flex flex-wrap gap-2">
          {[{ id: undefined, title: "tasks.filter.all" as const }, ...groups].map(({ id, title }) => (
            <button
              key={id ?? "all"}
              type="button"
              aria-pressed={only?.id === id}
              onClick={() => setPicked(id)}
              className="min-h-12 rounded-lg border border-border bg-card px-4 text-left font-semibold text-muted-foreground outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-foreground forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]"
            >
              <Say k={title} />
            </button>
          ))}
        </div>
      )}
      <div data-tour="formats-list" className="space-y-8">
        {(only ? [only] : groups).map(({ id, list }) => (
          <div key={id}>{list}</div>
        ))}
      </div>
    </div>
  );
}

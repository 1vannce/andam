"use client";

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

// How many of each show before "See all".
export const FEW = 4;

// The subjects, with chips above them to show only one, as the groups on Formats do
// (../formats/format-groups.tsx). `section` is the subject as drawn on the server. No name
// means no subject. With one group there is nothing to pick, so no chips.
export function StudyGroups({
  groups,
}: {
  groups: { id: string; name: string | null; section: ReactNode }[];
}) {
  const [picked, setPicked] = useState<string>();
  const t = useText();
  // Next.js keeps this page in memory after leaving it. Coming back shows every subject, so a
  // note written since is not hidden.
  useLayoutEffect(() => () => setPicked(undefined), []);
  // All of them again if the picked one is gone, such as after its last note is deleted.
  const only = groups.find(({ id }) => id === picked);

  const chip = (id: string | undefined, name: ReactNode) => (
    <button
      key={id ?? "all"}
      type="button"
      aria-pressed={only?.id === id}
      onClick={() => setPicked(id)}
      className="min-h-12 max-w-full rounded-lg border border-border bg-card px-4 text-left font-semibold wrap-anywhere text-muted-foreground outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-foreground forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]"
    >
      {name}
    </button>
  );

  return (
    <div className="space-y-8">
      {groups.length > 1 && (
        <div role="group" aria-label={t("tasks.show")} className="flex flex-wrap gap-2">
          {chip(undefined, <Say k="tasks.filter.all" />)}
          {groups.map(({ id, name }) => chip(id, name ?? <Say k="space.none" />))}
        </div>
      )}
      <div className="space-y-12">
        {(only ? [only] : groups).map(({ id, section }) => (
          <div key={id}>{section}</div>
        ))}
      </div>
    </div>
  );
}

// The first few cards, and a button for the rest. `className` sets the columns.
export function FewCards({
  title,
  subject,
  cards,
  className,
}: {
  title: PlainKey;
  subject: string | null;
  cards: { id: string; card: ReactNode }[];
  className: string;
}) {
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const t = useText();
  return (
    <div className="min-w-0 space-y-3">
      <h3 className="font-semibold text-muted-foreground">
        <Say k={title} />
      </h3>
      <ul ref={list} className={cn("grid gap-3", className)}>
        {(all ? cards : cards.slice(0, FEW)).map(({ id, card }) => (
          <li key={id} className="min-w-0">
            {card}
          </li>
        ))}
      </ul>
      {!all && cards.length > FEW && (
        <Button
          variant="gray"
          aria-label={t("study.seeAllNamed", cards.length, t(title), subject ?? t("space.none"))}
          onClick={() => {
            setAll(true);
            // The button goes away, so the focus moves on to the first card it brought.
            requestAnimationFrame(() =>
              list.current?.children[FEW]?.querySelector<HTMLElement>("a")?.focus(),
            );
          }}
        >
          <Say k="study.seeAll" args={[cards.length]} />
        </Button>
      )}
    </div>
  );
}

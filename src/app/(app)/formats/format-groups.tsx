"use client";

import { FileTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { matches, NothingFound, SearchBox, useSearch } from "@/components/search-box";
import { Say } from "@/components/say";
import { readRecent, recentKey, useStored } from "@/lib/device-store";
import type { PlainKey } from "@/lib/text";
import { useText } from "@/lib/use-text";

type Group = {
  id: string;
  title: PlainKey;
  heading: ReactNode;
  cards: { id: string; name: string; card: ReactNode }[];
};

// The groups of formats, with a search box and buttons above them to show only one.
// `heading` and `card` are drawn on the server. With one group there is nothing to pick, so
// no buttons.
export function FormatGroups({ userId, groups }: { userId: string; groups: Group[] }) {
  const [picked, setPicked] = useState<string>();
  const search = useSearch();
  const t = useText();
  // Next.js keeps this page in memory after leaving it. Coming back shows every group, so a
  // format made since is not hidden.
  useLayoutEffect(() => () => setPicked(undefined), []);
  // All of them again if the picked group is gone, such as after its last format is deleted.
  const only = groups.find(({ id }) => id === picked);
  const shown = (only ? [only] : groups)
    .map((group) => ({
      ...group,
      cards: group.cards.filter(({ name }) => matches(name, search.query)),
    }))
    .filter(({ cards }) => cards.length > 0);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <SearchBox label="search.formats" search={search} />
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
        <NothingFound query={search.query} found={shown.length > 0} />
      </div>
      {!only && !search.query && <UsedLately userId={userId} groups={groups} />}
      <div data-tour="formats-list" className="space-y-8">
        {shown.map(({ id, heading, cards }) => (
          <section key={id} className="space-y-4">
            {heading}
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {cards.map(({ id, card }) => (
                <li key={id} className="min-w-0">
                  {card}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

// The last formats opened on this device, as short rows, since each has its card below too.
// One deleted since is left out.
function UsedLately({ userId, groups }: { userId: string; groups: Group[] }) {
  const all = groups.flatMap(({ cards }) => cards);
  const recent = readRecent(useStored(recentKey(userId))).flatMap(
    (id) => all.find((format) => format.id === id) ?? [],
  );
  if (recent.length === 0) return null;
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">
        <Say k="formats.recent" />
      </h2>
      <ul className="grid gap-3 md:grid-cols-3">
        {recent.map(({ id, name }) => (
          <li key={id} className="min-w-0">
            <Link
              href={`/fill/${id}`}
              className="flex h-full min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
            >
              <FileTextIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

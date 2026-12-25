"use client";

import { FileTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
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
          <ChipRow label={t("tasks.show")} groups={groups}>
            {[{ id: undefined, title: "tasks.filter.all" as const }, ...groups].map(({ id, title }) => (
              <button
                key={id ?? "all"}
                type="button"
                aria-pressed={only?.id === id}
                onClick={() => setPicked(id)}
                className="min-h-12 rounded-lg border border-border bg-card px-4 text-left font-semibold max-md:shrink-0 max-md:px-(--chip-space,--spacing(4)) max-md:whitespace-nowrap text-muted-foreground outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-foreground forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]"
              >
                <Say k={title} />
              </button>
            ))}
          </ChipRow>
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

// The buttons that pick a group. On a phone they are one row, to both edges of the screen, that
// scrolls sideways. The space around the row keeps the focus ring whole. From 768 px they wrap.
function ChipRow({ label, groups, children }: { label: string; groups: Group[]; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  // A row that ends between two chips looks like all of them, so the space in the chips changes
  // a little to end the row inside one. Their size is not known before: it differs by language.
  useLayoutEffect(() => {
    const box = row.current!;
    const chips = [...box.children];
    const fit = () => {
      if (box.clientWidth === 0) return; // the page is hidden
      const space = parseFloat(getComputedStyle(chips[0]).paddingLeft);
      const words = chips.map((chip) => chip.getBoundingClientRect().width - 2 * space);
      const best = CHIP_SPACES.find((space) => endsInChip(words, space, box.clientWidth));
      box.style.setProperty("--chip-space", `${best ?? CHIP_SPACES[0]}px`);
    };
    const watch = new ResizeObserver(fit);
    for (const part of [box, ...chips]) watch.observe(part);
    return () => watch.disconnect();
  }, [groups]);
  // Coming back shows every group again, and "All" is the first chip.
  useLayoutEffect(() => {
    const box = row.current!;
    return () => {
      box.scrollLeft = 0;
    };
  }, []);
  return (
    // The outer box takes the gap to what is above and below.
    <div>
      <div
        ref={row}
        role="group"
        aria-label={label}
        data-chip-row
        // A browser leaves a chip that is partly in view where it is. Not on a tap, which could
        // move the chip from under the finger.
        onFocus={({ target }) => {
          if (target.matches(":focus-visible")) target.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}
        className="flex gap-2 max-md:-mx-4 max-md:-my-1 max-md:scroll-px-4 max-md:overflow-x-auto max-md:px-4 max-md:py-1 max-md:[scrollbar-width:none] md:flex-wrap"
      >
        {children}
      </div>
    </div>
  );
}

// The space at each side of a chip's words, in px. The first is the usual one.
const CHIP_SPACES = [16, 12, 24];

// Whether a row this wide ends well inside a chip, or has room for all of them.
export function endsInChip(words: number[], space: number, width: number): boolean {
  let left = 16; // the edge of the screen
  for (const word of words) {
    const right = left + word + 2 * space;
    if (right > width - 16) return width - left >= 20 && right - width >= 20;
    left = right + 8; // the gap
  }
  return true;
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

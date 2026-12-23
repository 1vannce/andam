"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { Say } from "@/components/say";
import { Input } from "@/components/ui/input";
import type { PlainKey } from "@/lib/text";
import { useReady } from "@/lib/use-ready";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

// Letters only, so "nino" finds "Niño".
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

// Whether a title has every word typed, in any order. Nothing typed matches all.
export function matches(title: string, query: string) {
  const text = plain(title);
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

// What is typed in a search box, with no spaces around it.
export function useSearch() {
  const [typed, setTyped] = useState("");
  // Next.js keeps a page in memory after leaving it. Coming back shows the whole list, so
  // something saved since is not hidden.
  useLayoutEffect(() => () => setTyped(""), []);
  return { typed, setTyped, query: typed.trim() };
}

// A box that filters the list under it as you type. `label` says what it searches.
export function SearchBox({
  label,
  search,
}: {
  label: PlainKey;
  search: ReturnType<typeof useSearch>;
}) {
  const t = useText();
  // Text typed before the page's script runs is never heard.
  const ready = useReady();
  return (
    <div className="relative max-w-xl">
      <MagnifyingGlassIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={t(label)}
        placeholder={t(label)}
        autoComplete="off"
        readOnly={!ready}
        value={search.typed}
        onChange={(event) => search.setTyped(event.target.value)}
        className="bg-card pl-12"
      />
    </div>
  );
}

// Says so when no title has the words. Always on the page, so a screen reader hears it.
export function NothingFound({ query, found }: { query: string; found: boolean }) {
  return (
    <p role="status" className="wrap-anywhere text-muted-foreground empty:hidden">
      {query && !found && <Say k="search.none" args={[query]} />}
    </p>
  );
}

// One list of cards with a search box above it. `card` is drawn on the server.
export function SearchList({
  label,
  cards,
  className,
}: {
  label: PlainKey;
  cards: { id: string; title: string; card: ReactNode }[];
  className?: string;
}) {
  const search = useSearch();
  const shown = cards.filter(({ title }) => matches(title, search.query));
  return (
    <div className="space-y-6">
      <SearchBox label={label} search={search} />
      <NothingFound query={search.query} found={shown.length > 0} />
      {shown.length > 0 && (
        <ul className={cn("grid gap-3", className)}>
          {shown.map(({ id, card }) => (
            <li key={id} className="min-w-0">
              {card}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Download, type DownloadPiece } from "@/components/download";
import { PageTitle } from "@/components/page-title";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Formulas } from "@/lib/formulas";
import { useText } from "@/lib/use-text";

type Props = {
  // The file's name, until the user changes it.
  name: string;
  // For a portfolio, which others will read.
  best: boolean;
  works: { id: string; title: string; subject: string | null; piece: DownloadPiece }[];
  // The works that are in the file when the page opens, in order.
  startWith: string[];
  // The number shown when there are more works than that.
  more: number | null;
  formulas: Formulas;
};

// The same list with the item at `from` moved to `to`.
export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

// Pick saved works, put them in order, then download them as one file. Nothing is saved:
// the order and the file name last only while the page is open.
export function DownloadSeveral({ name: firstName, best, works, startWith, more, formulas }: Props) {
  const [ids, setIds] = useState(startWith);
  const [name, setName] = useState(firstName);
  // What to tell a screen reader after a move.
  const [said, setSaid] = useState<{ title: string; place: number }>();
  const id = useId();
  const t = useText();
  const root = useRef<HTMLDivElement>(null);
  // The button just used goes away or moves with its work, so the focus is put back: on
  // the first of these that is there and can be used.
  const next = useRef<string[]>(undefined);
  useLayoutEffect(() => {
    if (!next.current) return;
    const buttons = next.current.map((query) =>
      root.current?.querySelector<HTMLElement>(`${query}:enabled`),
    );
    next.current = undefined;
    buttons.find(Boolean)?.focus({ preventScroll: true });
  });

  // A work deleted while this page was open drops out, so the numbers stay in a row.
  const picked = ids.flatMap((pick) => works.find((work) => work.id === pick) ?? []);
  const others = works.filter((work) => !ids.includes(work.id));

  function move(from: number, way: "up" | "down") {
    const to = way === "up" ? from - 1 : from + 1;
    const { id: workId, title } = picked[from];
    const row = `[data-work="${workId}"]`;
    // At an end of the list, that button is off.
    next.current = [`${row} [data-way=${way}]`, `${row} [data-way]`];
    setIds(moved(picked.map((work) => work.id), from, to));
    setSaid({ title, place: to + 1 });
  }

  // The same button of the work that takes its place, or of the last one.
  const nearby = (list: string, place: number) => [
    `${list} li:nth-child(${place + 1}) [data-switch]`,
    `${list} li:last-child [data-switch]`,
    "[data-switch]",
  ];

  function takeOut(place: number) {
    next.current = nearby("ol", place);
    setIds(picked.filter((_, i) => i !== place).map((work) => work.id));
    setSaid(undefined);
  }

  function add(place: number) {
    const { id: workId, title } = others[place];
    next.current = nearby("ul", place);
    setIds([...picked.map((work) => work.id), workId]);
    setSaid({ title, place: picked.length + 1 });
  }

  return (
    <div ref={root} className="space-y-8">
      <div className="space-y-2">
        <PageTitle>
          <Say k={best ? "shelf.portfolioTitle" : "together.title"} />
        </PageTitle>
        <p className="text-muted-foreground">
          <Say k={best ? "shelf.portfolioIntro" : "together.intro"} />
        </p>
      </div>

      <section aria-labelledby={`${id}-picked`} className="space-y-2">
        <h2 id={`${id}-picked`} className="text-xl font-semibold">
          <Say k="together.inFile" args={[picked.length]} />
        </h2>
        {picked.length === 0 && (
          <p className="text-muted-foreground">
            <Say k={best && startWith.length === 0 ? "shelf.noneBest" : "together.pickOne"} />
          </p>
        )}
        <ol className="space-y-2">
          {picked.map(({ id: workId, title, subject }, i) => (
            <li
              key={workId}
              data-work={workId}
              className="flex min-h-14 items-center gap-1 rounded-xl border border-border bg-card py-1 pr-1 pl-4 max-[20rem]:flex-wrap max-[20rem]:gap-0 max-[20rem]:px-0"
            >
              <span aria-hidden className="w-6 shrink-0 font-semibold tabular-nums max-[20rem]:w-9 max-[20rem]:pl-3">
                {i + 1}
              </span>
              <Titles title={title} subject={subject} />
              <Button
                variant="ghost"
                data-way="up"
                className="size-12 shrink-0 p-0"
                aria-label={t("together.up", title)}
                disabled={i === 0}
                onClick={() => move(i, "up")}
              >
                <ArrowUpIcon aria-hidden className="size-5" />
              </Button>
              <Button
                variant="ghost"
                data-way="down"
                className="size-12 shrink-0 p-0"
                aria-label={t("together.down", title)}
                disabled={i === picked.length - 1}
                onClick={() => move(i, "down")}
              >
                <ArrowDownIcon aria-hidden className="size-5" />
              </Button>
              <Button
                variant="ghost"
                className="size-12 shrink-0 p-0"
                aria-label={t("together.out", title)}
                data-switch
                onClick={() => takeOut(i)}
              >
                <XIcon aria-hidden className="size-5" />
              </Button>
            </li>
          ))}
        </ol>
        <p role="status" className="sr-only">
          {said && <Say k="together.movedTo" args={[said.title, said.place]} />}
        </p>
      </section>

      {others.length > 0 && (
        <section aria-labelledby={`${id}-others`} className="space-y-2">
          <h2 id={`${id}-others`} className="text-xl font-semibold">
            <Say k={picked.length > 0 ? "together.others" : "nav.items"} />
          </h2>
          <ul className="space-y-2">
            {others.map(({ id: workId, title, subject }, i) => (
              <li key={workId}>
                <button
                  type="button"
                  data-switch
                  onClick={() => add(i)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <PlusIcon aria-hidden className="size-5 shrink-0" />
                  <Titles title={title} subject={subject} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {more !== null && (
        <p className="text-sm text-muted-foreground">
          <Say k="together.more" args={[more]} />
        </p>
      )}

      {picked.length > 0 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={`${id}-name`} className="block font-semibold">
              <Say k="together.fileName" />
            </label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={200}
              autoComplete="off"
              className="bg-card sm:w-96"
            />
          </div>
          <Download
            title={name.trim() || firstName}
            pieces={picked.map(({ piece }) => piece)}
            formulas={formulas}
          />
        </div>
      )}
    </div>
  );
}

const Titles = ({ title, subject }: { title: string; subject: string | null }) => (
  <span className="min-w-0 flex-1 wrap-anywhere max-[20rem]:basis-24">
    <span className="block font-semibold">{title}</span>
    {subject && <span className="block text-sm text-muted-foreground">{subject}</span>}
  </span>
);

"use client";

import { ArrowDownIcon, ArrowUpIcon, XIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { addToSet, orderSet, takeFromSet } from "./actions";

type Row = { id: string; title: string; isFile: boolean; kind: ReactNode };
type SetRow = Row & {
  // Things move only among their own group, since a set always has flashcards before quizzes.
  group: string | null;
};

// The things of each group, in order.
const byGroup = (rows: SetRow[]) =>
  [...new Set(rows.map(({ group }) => group))].map((group) =>
    rows.filter((row) => row.group === group).map(({ id }) => id),
  );

// What is in one part of a set, in the order it is studied. Taking a thing out never deletes it.
export function SetItems({ setId, rows: saved }: { setId: string; rows: SetRow[] }) {
  const { pending, error, save } = useSave();
  // A move shows at once and is saved behind it, so quick taps do not wait for each other.
  const order = useSave({ background: true });
  const [moved, setMoved] = useState<string[]>();
  // What to tell a screen reader after a move.
  const [said, setSaid] = useState<{ title: string; place: number }>();
  const t = useText();
  const list = useRef<HTMLUListElement>(null);
  // The button just used moves with its row, so the focus is put back: on the first of these
  // that is there and can be used.
  const next = useRef<string[]>(undefined);
  const focusFirst = (queries: string[]) =>
    queries
      .map((query) => list.current?.querySelector<HTMLElement>(`${query}:enabled`))
      .find(Boolean)
      ?.focus({ preventScroll: true });
  const moves = useRef(0);
  // The order that is saved, as far as this page knows, by group.
  const from = useRef<string[][]>([]);
  useLayoutEffect(() => {
    if (!next.current) return;
    focusFirst(next.current);
    next.current = undefined;
  });
  // The order saved somewhere else can show only after a refused row went back, and put
  // the row where the arrow in use is off.
  const late = useRef<string[]>(undefined);
  const savedOrder = saved.map(({ id }) => id).join();
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (late.current && (active === document.body || active?.matches(":disabled"))) {
      focusFirst(late.current);
    }
    late.current = undefined;
  }, [savedOrder]);
  // Next.js keeps this page in memory after leaving it. Coming back shows the saved order.
  useLayoutEffect(
    () => () => {
      setMoved(undefined);
      setSaid(undefined);
    },
    [],
  );

  // Once a thing is added or taken out, the order that came with it is the right one.
  if (moved && (moved.length !== saved.length || saved.some(({ id }) => !moved.includes(id)))) {
    setMoved(undefined);
  }
  const rows = moved
    ? moved.flatMap((id) => saved.find((row) => row.id === id) ?? [])
    : saved;

  function move(at: number, way: "up" | "down") {
    const to = way === "up" ? at - 1 : at + 1;
    const after = [...rows];
    [after[at], after[to]] = [after[to], after[at]];
    const ids = after.map(({ id }) => id);
    const row = `[data-item="${rows[at].id}"]`;
    // At an end of the list, that button is off.
    next.current = [`${row} [data-way=${way}]`, `${row} [data-way]`];
    late.current = undefined;
    setMoved(ids);
    const { title, group } = rows[at];
    const place = rows.slice(0, to + 1).filter((other) => other.group === group).length;
    setSaid({ title, place });
    const turn = ++moves.current;
    // While a save is still on its way, the order that shows is not saved yet.
    if (!order.pending) from.current = byGroup(rows);
    // Read when its turn comes: the move before it has been saved, or has not.
    order.save(() => orderSet({ setId, itemIds: ids, from: from.current }), {
      onSaved: () => {
        from.current = byGroup(after);
      },
      onFailed: () => {
        // A newer move holds the whole order, and is still to be saved.
        if (turn !== moves.current) return;
        // The row goes back, maybe to where the arrow in use is off. The focus stays with it.
        const held = document.activeElement as HTMLElement | null;
        if (held?.dataset.way && list.current?.contains(held)) {
          const kept = `[data-item="${held.closest<HTMLElement>("[data-item]")!.dataset.item}"]`;
          next.current = [`${kept} [data-way=${held.dataset.way}]`, `${kept} [data-way]`];
          late.current = next.current;
        }
        setMoved(undefined);
        setSaid(undefined);
      },
    });
  }

  return (
    <div className="space-y-2">
      <ul ref={list} className="space-y-2">
        {rows.map(({ id, title, isFile, kind, group }, i) => {
          const canMove = { up: rows[i - 1]?.group === group, down: rows[i + 1]?.group === group };
          const name = (
            <>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted-foreground">{kind}</span>
            </>
          );
          const className =
            "min-w-0 flex-1 rounded-lg px-3 py-2 wrap-anywhere max-[20rem]:basis-full sm:px-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring";
          return (
            <li key={id} data-item={id} className="flex items-center rounded-xl border border-border bg-card p-1 max-[20rem]:flex-wrap max-[20rem]:p-0 sm:gap-1">
              {isFile ? (
                // Not a `Link`, for the same reason as in ../../files/file-rows.tsx.
                <a href={`/files/${id}`} target="_blank" rel="noopener" className={className}>
                  {name}
                </a>
              ) : (
                <Link href={`/items/${id}`} className={className}>
                  {name}
                </Link>
              )}
              {(canMove.up || canMove.down) && (
                <>
                  <Button
                    variant="ghost"
                    data-way="up"
                    className="size-12 shrink-0 p-0"
                    aria-label={t("together.up", title)}
                    disabled={pending || !canMove.up}
                    onClick={() => move(i, "up")}
                  >
                    <ArrowUpIcon aria-hidden className="size-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    data-way="down"
                    className="size-12 shrink-0 p-0"
                    aria-label={t("together.down", title)}
                    disabled={pending || !canMove.down}
                    onClick={() => move(i, "down")}
                  >
                    <ArrowDownIcon aria-hidden className="size-5" />
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                className="size-12 shrink-0 p-0"
                aria-label={t("together.out", title)}
                disabled={pending}
                onClick={() => save(() => takeFromSet({ setId, itemId: id }))}
              >
                <XIcon aria-hidden className="size-5" />
              </Button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {said && <Say k="together.movedTo" args={[said.title, said.place]} />}
      </p>
      <ErrorText>{error ?? order.error}</ErrorText>
    </div>
  );
}

// What can still go in the set, to tick and add at once.
export function AddItems({ setId, rows }: { setId: string; rows: Omit<Row, "isFile">[] }) {
  const [ticked, setTicked] = useState<string[]>([]);
  // Only what is still here to add.
  const ids = ticked.filter((id) => rows.some((row) => row.id === id));
  const { pending, error, save } = useSave();
  // Next.js keeps this page in memory after leaving it. Old ticks must not wait there.
  useLayoutEffect(() => () => setTicked([]), []);
  return (
    <div className="space-y-4">
      <ul className="space-y-1">
        {rows.map(({ id, title, kind }) => (
          <li key={id}>
            <label className="flex min-h-12 items-center gap-3 wrap-anywhere">
              <input
                type="checkbox"
                checked={ids.includes(id)}
                disabled={pending}
                onChange={() =>
                  setTicked(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id])
                }
                className="size-5 shrink-0 accent-primary"
              />
              <span className="min-w-0">
                <span className="block">{title}</span>
                <span className="block text-sm text-muted-foreground">{kind}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
      <Button
        variant="outline"
        disabled={pending || ids.length === 0}
        onClick={() => save(() => addToSet({ setId, itemIds: ids }))}
      >
        {pending ? <Say k="common.saving" /> : <Say k="sets.addTicked" args={[ids.length]} />}
      </Button>
    </div>
  );
}

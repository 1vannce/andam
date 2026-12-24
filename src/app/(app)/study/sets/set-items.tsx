"use client";

import { XIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { addToSet, takeFromSet } from "./actions";

type Row = { id: string; title: string; isFile: boolean; kind: ReactNode };

// What is in one part of a set. Taking a thing out never deletes it.
export function SetItems({ setId, rows }: { setId: string; rows: Row[] }) {
  const { pending, error, save } = useSave();
  const t = useText();
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {rows.map(({ id, title, isFile, kind }) => {
          const name = (
            <>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted-foreground">{kind}</span>
            </>
          );
          const className =
            "min-w-0 flex-1 rounded-lg px-4 py-2 wrap-anywhere outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring";
          return (
            <li key={id} className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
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
      <ErrorText>{error}</ErrorText>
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

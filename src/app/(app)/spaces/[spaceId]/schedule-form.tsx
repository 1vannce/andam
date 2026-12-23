"use client";

import { PlusIcon, TrashIcon } from "@phosphor-icons/react/ssr";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readDays, readTime } from "@/lib/class-times";
import { MAX_MEETINGS, type Meeting } from "@/lib/study-load";
import { cn } from "@/lib/utils";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { setSpaceSchedule } from "../actions";
import { TIMES_HASH } from "./times-hash";

const EMPTY: Meeting = { days: "", time: "", room: "" };
const PARTS = ["days", "time", "room"] as const;

// The subject's class times, typed by hand: the same days, time and room as the study
// load gives. Under the days, what Andam reads from them, so Home shows each class.
export function ScheduleForm({ spaceId, schedule }: { spaceId: string; schedule: Meeting[] }) {
  const [rows, setRows] = useState(schedule.length > 0 ? schedule : [EMPTY]);
  const [saved, setSaved] = useState(false);
  const { pending, error, save } = useSave();
  const t = useText();
  const id = useId();

  // From "Add class times" on Home: this opens its closed card. The mark then goes off the
  // address, so going back or a reload does not do it again.
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (window.location.hash !== TIMES_HASH) return;
    const frame = requestAnimationFrame(() => {
      const card = form.current?.closest("details");
      if (card) card.open = true;
      card?.scrollIntoView();
      form.current?.querySelector("input")?.focus({ preventScroll: true });
    });
    router.replace(pathname, { scroll: false });
    return () => cancelAnimationFrame(frame);
  }, [router, pathname]);

  // After a save the page brings what is saved now. The boxes show it.
  const stored = JSON.stringify(schedule);
  const [shown, setShown] = useState(stored);
  if (shown !== stored) {
    setShown(stored);
    setRows(schedule.length > 0 ? schedule : [EMPTY]);
  }

  // Next.js keeps this page in memory after leaving it. Old messages must not wait there.
  useLayoutEffect(() => () => setSaved(false), []);

  function change(i: number, next: Partial<Meeting>) {
    setRows(rows.map((row, n) => (n === i ? { ...row, ...next } : row)));
    setSaved(false);
  }

  return (
    <form
      ref={form}
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(false);
        save(() => setSpaceSchedule({ id: spaceId, schedule: rows }), {
          onSaved: () => setSaved(true),
        });
      }}
    >
      <p id={`${id}-note`} className="text-sm text-muted-foreground">
        <Say k="schedule.note" />
      </p>
      <ol className="divide-y divide-border">
        {rows.map((row, i) => {
          const days = row.days.trim() ? readDays(row.days) : undefined;
          // What is typed but cannot be read, shown on the row it is in.
          const wrong = {
            days: Boolean(row.days.trim()) && !days,
            time: Boolean(row.time.trim()) && !readTime(row.time),
            room: false,
          };
          return (
            <li key={i} className="py-4 first:pt-0 last:pb-0">
              <div className="grid grid-cols-[1fr_auto] items-start gap-3">
                {PARTS.map((part) => (
                  // The bin is beside the days. A time and a room need the whole line.
                  <div key={part} className={cn("space-y-1", part !== "days" && "col-span-2")}>
                    <label htmlFor={`${id}-${i}-${part}`} className="block text-sm font-semibold">
                      <Say k={`load.${part}`} />
                    </label>
                    <Input
                      id={`${id}-${i}-${part}`}
                      value={row[part]}
                      onChange={(event) => change(i, { [part]: event.target.value })}
                      maxLength={40}
                      autoComplete="off"
                      aria-invalid={wrong[part] || undefined}
                      aria-describedby={
                        part === "room" ? `${id}-note` : `${id}-${i}-${part}-read ${id}-note`
                      }
                    />
                    {part === "days" && (
                      <p id={`${id}-${i}-days-read`} className="text-sm text-muted-foreground empty:hidden">
                        {days && row.days.trim().length > 3 ? (
                          <Say k="schedule.reads" args={[days.join("")]} />
                        ) : (
                          wrong.days && <Say k="schedule.unreadable" />
                        )}
                      </p>
                    )}
                    {part === "time" && (
                      <p id={`${id}-${i}-time-read`} className="text-sm text-muted-foreground empty:hidden">
                        {wrong.time && <Say k="schedule.timeUnreadable" />}
                      </p>
                    )}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  className="col-start-2 row-start-1 mt-6 size-13 p-0 text-muted-foreground"
                  aria-label={t("load.removeTimeNamed", i + 1)}
                  onClick={() => {
                    setRows(rows.filter((_, n) => n !== i));
                    setSaved(false);
                  }}
                >
                  <TrashIcon aria-hidden />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length === 0 && (
        <p className="text-muted-foreground">
          <Say k="schedule.none" />
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {rows.length < MAX_MEETINGS && (
          <Button
            variant="gray"
            onClick={() => {
              setRows([...rows, EMPTY]);
              setSaved(false);
            }}
          >
            <PlusIcon aria-hidden data-icon="inline-start" />
            <Say k="load.addTime" />
          </Button>
        )}
        {/* Not solid: the page's main button is "Use a format". */}
        <Button type="submit" variant="outline" disabled={pending}>
          <Say k={pending ? "common.saving" : "schedule.save"} />
        </Button>
        <p role="status" className="text-muted-foreground empty:hidden">
          {saved && <Say k="schedule.saved" />}
        </p>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

"use client";

import { useId, useLayoutEffect, useState } from "react";
import { ErrorText } from "@/components/error-text";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readDays, readTime } from "@/lib/class-times";
import { MAX_MEETINGS, type Meeting } from "@/lib/study-load";
import { useSave } from "@/lib/use-save";
import { useText } from "@/lib/use-text";
import { setSpaceSchedule } from "../actions";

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
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(false);
        save(() => setSpaceSchedule({ id: spaceId, schedule: rows }), {
          onSaved: () => setSaved(true),
        });
      }}
    >
      <p id={`${id}-note`} className="text-muted-foreground">
        <Say k="schedule.note" />
      </p>
      <ol className="space-y-4">
        {rows.map((row, i) => {
          const days = row.days.trim() ? readDays(row.days) : undefined;
          // What is typed but cannot be read, shown on the row it is in.
          const wrong = {
            days: Boolean(row.days.trim()) && !days,
            time: Boolean(row.time.trim()) && !readTime(row.time),
            room: false,
          };
          return (
            <li key={i} className="@container rounded-xl border border-border bg-card p-4">
              <div className="grid items-start gap-2 @lg:grid-cols-[1fr_1fr_1fr_auto]">
                {PARTS.map((part) => (
                  <div key={part} className="space-y-1">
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
                      className="bg-background"
                    />
                    {part === "days" && (
                      <p id={`${id}-${i}-days-read`} className="text-sm text-muted-foreground">
                        {days ? (
                          <Say k="schedule.reads" args={[days.join("")]} />
                        ) : (
                          wrong.days && <Say k="schedule.unreadable" />
                        )}
                      </p>
                    )}
                    {part === "time" && (
                      <p id={`${id}-${i}-time-read`} className="text-sm text-muted-foreground">
                        {wrong.time && <Say k="schedule.timeUnreadable" />}
                      </p>
                    )}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  className="justify-self-start @lg:mt-6"
                  aria-label={t("load.removeTimeNamed", i + 1)}
                  onClick={() => {
                    setRows(rows.filter((_, n) => n !== i));
                    setSaved(false);
                  }}
                >
                  <Say k="load.removeTime" />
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
            variant="outline"
            onClick={() => {
              setRows([...rows, EMPTY]);
              setSaved(false);
            }}
          >
            <Say k="load.addTime" />
          </Button>
        )}
        {/* Not solid: the page's main button is Add task. */}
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

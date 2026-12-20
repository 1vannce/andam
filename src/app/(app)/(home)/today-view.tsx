"use client";

import Link from "next/link";
import { useId, useSyncExternalStore } from "react";
import { Bone, RowBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { classesOn, readDays, readTime } from "@/lib/class-times";
import type { Meeting } from "@/lib/study-load";
import { DOT, type SubjectColor } from "@/lib/subject-colors";
import { localDate } from "@/lib/tasks";
import { cn } from "@/lib/utils";

const LINK =
  "inline-flex min-h-12 items-center rounded-lg font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring";

// The day, weekday and minute on this device, as one text so it only changes once a
// minute. Looked at again when the app comes back to the screen, since a phone can
// keep it open past midnight. The server leaves it unknown: its day may not be hers.
function useNow(): { date: string; day: number; minutes: number } | undefined {
  const now = useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      const timer = setInterval(onChange, 30_000);
      return () => {
        document.removeEventListener("visibilitychange", onChange);
        clearInterval(timer);
      };
    },
    () => {
      const at = new Date();
      return `${localDate(at)} ${at.getDay()} ${at.getHours() * 60 + at.getMinutes()}`;
    },
    () => undefined,
  );
  if (!now) return undefined;
  const [date, day, minutes] = now.split(" ");
  return { date, day: Number(day), minutes: Number(minutes) };
}

export function TodayView({
  subjects,
  tasks,
  className,
}: {
  subjects: { id: string; name: string; color: SubjectColor | null; schedule: Meeting[] }[];
  tasks: { id: string; title: string; dueDate: string; subject: string | null }[];
  className?: string;
}) {
  const now = useNow();
  const id = useId();

  if (!now) return <TodayBones className={className} />;

  const classes = classesOn(now.day, subjects);
  const readable = (meeting: Meeting) => Boolean(readDays(meeting.days) && readTime(meeting.time));
  const hasSchedule = subjects.some(({ schedule }) => schedule.some(readable));
  // Subjects with a class time that cannot be read, so it shows on no day.
  const unread = subjects.filter(({ schedule }) => schedule.some((m) => !readable(m)));
  const due = tasks
    .filter(({ dueDate }) => dueDate === now.date)
    .toSorted((a, b) => a.title.localeCompare(b.title));
  const late = tasks.filter(({ dueDate }) => dueDate < now.date).length;

  return (
    <section aria-labelledby={`${id}-title`} className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={`${id}-title`} className="text-xl font-semibold">
          <Say k="today.title" />
        </h2>
        <p className="text-muted-foreground">
          <Say k="today.date" args={[now.date]} />
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">
          <Say k="today.classes" />
        </h3>
        {classes.length > 0 ? (
          <ul className="divide-y divide-border border-y border-border">
            {classes.map((item, i) => {
              const going = item.start <= now.minutes && now.minutes < item.end;
              const over = now.minutes >= item.end;
              return (
                <li
                  key={`${item.spaceId}-${i}`}
                  className={cn("flex items-start gap-3 py-3", over && "text-muted-foreground")}
                >
                  <span className="w-28 shrink-0 font-semibold tabular-nums">{item.time}</span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-center gap-2">
                      {item.color && (
                        <span
                          aria-hidden
                          className={cn(
                            "size-3 shrink-0 rounded-full ring-1 ring-foreground/20",
                            DOT[item.color as SubjectColor],
                          )}
                        />
                      )}
                      <Link
                        href={`/spaces/${item.spaceId}`}
                        className="min-w-0 font-semibold break-words underline decoration-input underline-offset-4 outline-none hover:decoration-current focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        {item.name}
                      </Link>
                      {going && (
                        <span className="shrink-0 rounded-sm border border-foreground px-2 text-sm font-semibold">
                          <Say k="today.now" />
                        </span>
                      )}
                    </span>
                    {item.room && <span className="block break-words text-muted-foreground">{item.room}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : hasSchedule ? (
          <p className="text-muted-foreground">
            <Say k="today.noClasses" />
          </p>
        ) : unread.length > 0 ? null : (
          <div>
            <p className="text-muted-foreground">
              <Say k="today.noSchedule" />
            </p>
            <Link href="/spaces" className={LINK}>
              <Say k="today.addTimes" />
            </Link>
          </div>
        )}
        {unread.length > 0 && (
          <div>
            <p className="text-muted-foreground">
              <Say k="today.unread" />
            </p>
            <ul className="flex flex-wrap gap-x-4">
              {unread.map((subject) => (
                <li key={subject.id}>
                  <Link href={`/spaces/${subject.id}`} className={LINK}>
                    {subject.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">
          <Say k="today.due" />
        </h3>
        {due.length > 0 ? (
          <ul className="divide-y divide-border border-y border-border">
            {due.map((task) => (
              <li key={task.id} className="space-y-1 py-3">
                <span className="block font-semibold break-words">{task.title}</span>
                {task.subject && (
                  <span className="block text-muted-foreground">{task.subject}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            <Say k="today.nothingDue" />
          </p>
        )}
        <div className="flex flex-wrap gap-x-4">
          {late > 0 && (
            <p className="inline-flex min-h-12 items-center font-semibold">
              <Say k="today.late" args={[late]} />
            </p>
          )}
          {(due.length > 0 || late > 0) && (
            <Link href="/tasks" className={LINK}>
              <Say k="today.seeTasks" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

// Shaped like Today: its title and two rows. Shown until the page knows the day.
export function TodayBones({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Skeleton>
        <div className="space-y-4">
          <Bone className="h-7 w-32" />
          <RowBones count={2} sub />
        </div>
      </Skeleton>
    </div>
  );
}

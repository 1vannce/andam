"use client";

import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useId } from "react";
import { Bone, RowBones, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { classesOn, readDays, readTime } from "@/lib/class-times";
import type { Meeting } from "@/lib/study-load";
import { DOT, type SubjectColor } from "@/lib/subject-colors";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

export function TodayView({
  subjects,
}: {
  subjects: { id: string; name: string; color: SubjectColor | null; schedule: Meeting[] }[];
}) {
  const now = useNow();
  const id = useId();

  if (!now) return <TodayBones />;

  const classes = classesOn(now.day, subjects);
  const readable = (meeting: Meeting) => Boolean(readDays(meeting.days) && readTime(meeting.time));
  const hasSchedule = subjects.some(({ schedule }) => schedule.some(readable));
  // Subjects with a class time that cannot be read, so it shows on no day.
  const unread = subjects.filter(({ schedule }) => schedule.some((m) => !readable(m)));

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        <Say k="today.title" />
      </h2>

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
                  className={cn(
                    "relative space-y-1 py-3 hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring has-[a:active]:bg-muted",
                    over && "text-muted-foreground",
                  )}
                >
                  {/* On its own line, so a time never breaks in the middle. */}
                  <span className="block break-words font-semibold tabular-nums">{item.time}</span>
                  <span className="block space-y-1">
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
                      {/* The link covers the whole row, so the tap target is the row. */}
                      <Link
                        href={`/spaces/${item.spaceId}`}
                        className="min-w-0 font-semibold break-words outline-none after:absolute after:inset-0"
                      >
                        {item.name}
                      </Link>
                      {going && (
                        <span className="shrink-0 rounded-sm border border-foreground px-2 text-sm font-semibold">
                          <Say k="today.now" />
                        </span>
                      )}
                      {/* Shows that the row can be tapped. */}
                      <CaretRightIcon aria-hidden className="ml-auto size-5 shrink-0 text-muted-foreground" />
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
          <div className="space-y-2">
            <p className="text-muted-foreground">
              <Say k="today.noSchedule" />
            </p>
            <Link href="/spaces" className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}>
              <Say k="today.addTimes" />
            </Link>
          </div>
        )}
        {unread.length > 0 && (
          <div className="space-y-2">
            <p className="text-muted-foreground">
              <Say k="today.unread" />
            </p>
            <ul className="flex flex-wrap gap-2">
              {unread.map((subject) => (
                <li key={subject.id} className="max-w-full">
                  <Link href={`/spaces/${subject.id}`} className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}>
                    {subject.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

// Shaped like Today: its title and two rows. Shown until the page knows the day.
export function TodayBones() {
  return (
    <Skeleton>
      <div className="space-y-4">
        <Bone className="h-7 w-32" />
        <RowBones count={2} sub />
      </div>
    </Skeleton>
  );
}

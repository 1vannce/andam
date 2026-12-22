"use client";

import Link from "next/link";
import { useId } from "react";
import { Bone, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { SubjectChip } from "@/components/subject-chip";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { classesOn, readDays, readTime } from "@/lib/class-times";
import type { Meeting } from "@/lib/study-load";
import { paper, type SubjectColor } from "@/lib/subject-colors";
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
          <ul className="space-y-3">
            {classes.map((item, i) => {
              const going = item.start <= now.minutes && now.minutes < item.end;
              const over = now.minutes >= item.end;
              const color = item.color as SubjectColor | null;
              return (
                <li
                  key={`${item.spaceId}-${i}`}
                  data-over={over || undefined}
                  className={cn(paper(color), "flex items-center gap-3 p-3")}
                >
                  <SubjectChip name={item.name} color={color} />
                  <div className="min-w-0 flex-1">
                    {/* The link covers the whole card, so the tap target is the card. */}
                    <Link
                      href={`/spaces/${item.spaceId}`}
                      className={cn(
                        "block break-words outline-none after:absolute after:inset-0",
                        over ? "font-semibold text-muted-foreground" : "font-bold",
                      )}
                    >
                      {item.name}
                    </Link>
                    <p className="text-sm break-words text-muted-foreground">
                      {/* Kept whole, so a time does not break in the middle. */}
                      <span className="inline-block">{item.room ? `${item.time},` : item.time}</span>
                      {item.room && ` ${item.room}`}
                    </p>
                  </div>
                  {/* In words too, so a class that is on or over does not depend on color. */}
                  {(going || over) && (
                    <span
                      className={cn(
                        "shrink-0 rounded-sm px-2 py-1 text-sm",
                        going
                          ? "bg-foreground font-bold text-white"
                          : "font-semibold text-muted-foreground",
                      )}
                    >
                      <Say k={going ? "today.now" : "today.over"} />
                    </span>
                  )}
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

// Shaped like Today: its title and two classes. Shown until the page knows the day.
export function TodayBones() {
  return (
    <Skeleton>
      <div className="space-y-4">
        <Bone className="h-7 w-32" />
        <div className="space-y-2">
          <Bone className="h-6 w-20" />
          <div className="space-y-3">
            {["w-3/5", "w-2/5"].map((width) => (
              <div
                key={width}
                className="flex items-center gap-3 rounded-xl border-2 border-border bg-card p-3"
              >
                <Bone className="size-10 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1">
                  <Bone className={width} />
                  <Bone className="h-4 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Skeleton>
  );
}

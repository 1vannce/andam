"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useState } from "react";
import { Bone, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { SubjectChip } from "@/components/subject-chip";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { classesOn, isReadable, knowsFreeDays, weekOf } from "@/lib/class-times";
import { TIMES_HASH } from "../spaces/[spaceId]/times-hash";
import type { Meeting } from "@/lib/study-load";
import { INK, paper, type SubjectColor } from "@/lib/subject-colors";
import { useNow } from "@/lib/use-now";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

type Subject = { id: string; name: string; color: SubjectColor | null; schedule: Meeting[] };

// The seven days, and the title above them, in line with "Your subjects" on a laptop.
const WEEK = "grid grid-cols-7 max-[20rem]:grid-cols-4 gap-1";
const TITLE_ROW = "lg:flex lg:min-h-12 lg:items-center";

// The week, with today picked at first, and the classes of the picked day.
// `subjects` are all she has now, also those with no class times.
export function TodayView({ subjects }: { subjects: Subject[] }) {
  const now = useNow();
  const id = useId();
  // A date once a day was pressed. "today" follows the day past midnight.
  const [picked, setPicked] = useState<string>();
  // Next.js keeps a page in memory after leaving it. It opens again on today.
  useLayoutEffect(() => () => setPicked(undefined), []);

  if (!now) return <TodayBones />;

  const week = weekOf(now.date);
  // A day of last week can still be picked just after midnight on Sunday.
  const shown = week.find(({ date }) => date === picked) ?? { date: now.date, day: now.day };
  const isToday = shown.date === now.date;
  const classes = classesOn(shown.day, subjects);
  const hasSchedule = subjects.some(({ schedule }) => schedule.some(isReadable));
  // Subjects with a class time that cannot be read, so it shows on no day.
  const unread = subjects.filter(({ schedule }) => schedule.some((m) => !isReadable(m)));

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      <div className={TITLE_ROW}>
        <h2 id={`${id}-title`} className="text-2xl font-semibold">
          {isToday ? <Say k="today.title" /> : <Say k="today.date" args={[shown.date]} />}
        </h2>
      </div>
      <WeekStrip
        week={week}
        subjects={subjects}
        today={now.date}
        shown={shown.date}
        onPick={(date) => setPicked(date === now.date ? "today" : date)}
      />
      {/* What a press on a day changed, for a screen reader. */}
      <p role="status" className="sr-only">
        {picked &&
          (classes.length > 0 || knowsFreeDays(subjects) ? (
            <Say k="week.day" args={[shown.date, classes.length]} />
          ) : (
            <Say k="today.date" args={[shown.date]} />
          ))}
      </p>

      <div className="space-y-4">
        {classes.length > 0 ? (
          <ul className="space-y-3">
            {classes.map((item, i) => {
              const going = isToday && item.start <= now.minutes && now.minutes < item.end;
              const over = isToday && now.minutes >= item.end;
              const color = item.color as SubjectColor | null;
              return (
                <li
                  key={`${item.spaceId}-${i}`}
                  data-over={over || undefined}
                  className={cn(paper(color), "flex items-center gap-3 p-3 max-[20rem]:flex-wrap")}
                >
                  <SubjectChip name={item.name} color={color} />
                  <div className="min-w-0 flex-1 max-[20rem]:basis-24">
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
            <Say k={isToday ? "today.noClasses" : "week.noClasses"} />
          </p>
        ) : unread.length > 0 ? null : (
          <div className="space-y-2">
            <p className="text-muted-foreground">
              <Say k={subjects.length > 1 ? "today.pickSubject" : "today.noSchedule"} />
            </p>
            {/* With no subject yet, the way to add one is already on the page. */}
            {subjects.length === 1 ? (
              <Link
                href={timesOf(subjects[0].id)}
                className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}
              >
                <Say k="today.addTimes" />
              </Link>
            ) : (
              <TimesLinks subjects={subjects} label="today.addTimesTo" />
            )}
          </div>
        )}
        {unread.length > 0 && (
          <div className="space-y-2">
            <p className="text-muted-foreground">
              <Say k="today.unread" />
            </p>
            <TimesLinks subjects={unread} />
          </div>
        )}
      </div>
    </section>
  );
}

// The form for a subject's class times, open. See ../spaces/[spaceId]/schedule-form.tsx.
const timesOf = (id: string) => `/spaces/${id}${TIMES_HASH}`;

// `label` says more than the name, for a screen reader: Home has a link with only that too.
function TimesLinks({ subjects, label }: { subjects: Subject[]; label?: "today.addTimesTo" }) {
  const t = useText();
  return (
    <ul className="flex flex-wrap gap-2 empty:hidden">
      {subjects.map(({ id, name }) => (
        <li key={id} className="max-w-full">
          <Link
            href={timesOf(id)}
            aria-label={label && t(label, name)}
            className={cn(buttonVariants({ variant: "gray" }), WRAPPING)}
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Monday to Sunday, with a dot for each class. Today is solid, and the picked day has an
// edge. The dots are only for the eye: a day's label says how many classes it has,
// or only its date when it may have some that cannot be read.
function WeekStrip({
  week,
  subjects,
  today,
  shown,
  onPick,
}: {
  week: ReturnType<typeof weekOf>;
  subjects: Subject[];
  today: string;
  shown: string;
  onPick: (date: string) => void;
}) {
  const t = useText();
  const sure = knowsFreeDays(subjects);
  return (
    <div role="group" aria-label={t("week.label")} className={WEEK}>
      {week.map(({ date, day }) => {
        const classes = classesOn(day, subjects);
        return (
          <button
            key={date}
            type="button"
            aria-label={
              classes.length > 0 || sure ? t("week.day", date, classes.length) : t("today.date", date)
            }
            aria-pressed={date === shown}
            aria-current={date === today ? "date" : undefined}
            onClick={() => onPick(date)}
            className="week-day flex min-h-19 min-w-0 flex-col items-center gap-1 rounded-lg border-2 border-transparent bg-muted py-2 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-pressed:border-foreground aria-[current=date]:bg-primary aria-[current=date]:text-primary-foreground"
          >
            <span className="text-xs">
              <Say k="week.short" args={[day]} />
            </span>
            <span className="font-bold">{Number(date.slice(-2))}</span>
            <span className="flex flex-wrap justify-center gap-1">
              {classes.map(({ color }, i) => (
                <span
                  key={i}
                  className={cn(
                    "class-dot size-1.5 rounded-full",
                    color ? INK[color as SubjectColor] : "text-muted-foreground",
                  )}
                />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Shaped like Today: its title, the week and two classes. Shown until the page knows the day.
export function TodayBones() {
  return (
    <Skeleton>
      <div className="space-y-4">
        <div className={TITLE_ROW}>
          <Bone className="h-8 w-32" />
        </div>
        <div className={WEEK}>
          {[1, 2, 3, 4, 5, 6, 7].map((day) => (
            <Bone key={day} className="h-19 rounded-lg" />
          ))}
        </div>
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
    </Skeleton>
  );
}

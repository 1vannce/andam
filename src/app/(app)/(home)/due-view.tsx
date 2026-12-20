"use client";

import { ClockCountdownIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useId } from "react";
import { Bone, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { addDays, dueSoon } from "@/lib/tasks";
import { useNow } from "@/lib/use-now";

type DueTask = { id: string; title: string; dueDate: string; subject: string | null };

// The next thing due, in the look's own color, and how many tasks are late. Shows
// nothing when there is neither. `tasks` are the unfinished ones with a date.
export function DueView({ tasks }: { tasks: DueTask[] }) {
  const now = useNow();
  const id = useId();

  if (tasks.length === 0) return null;
  if (!now) {
    return (
      <Skeleton>
        <Bone className="h-28 rounded-xl" />
      </Skeleton>
    );
  }
  const next = dueSoon(tasks, now.date);
  const late = tasks.filter(({ dueDate }) => dueDate < now.date).length;
  if (!next && late === 0) return null;

  return (
    <div className="space-y-2">
      {next && (
        <section
          aria-labelledby={id}
          className="relative flex items-start gap-4 rounded-xl bg-primary p-4 text-primary-foreground ring-offset-2 ring-offset-background has-focus-visible:ring-3 has-focus-visible:ring-ring"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <h2 id={id} className="text-sm font-semibold">
              {next.date === now.date ? (
                <Say k="today.due" />
              ) : next.date === addDays(now.date, 1) ? (
                <Say k="due.tomorrow" />
              ) : (
                <Say k="tasks.due" args={[next.date, now.date]} />
              )}
            </h2>
            <ul className="space-y-2">
              {next.tasks.map((task) => (
                <li key={task.id} className="break-words">
                  <span className="block text-xl font-semibold">{task.title}</span>
                  {task.subject && <span className="block text-sm">{task.subject}</span>}
                </li>
              ))}
            </ul>
            {/* The link covers the whole card. */}
            <Link
              href="/tasks"
              className="inline-block text-sm font-semibold underline underline-offset-4 outline-none after:absolute after:inset-0"
            >
              <Say k="today.seeTasks" />
            </Link>
          </div>
          <ClockCountdownIcon aria-hidden weight="duotone" className="size-8 shrink-0" />
        </section>
      )}
      {late > 0 && (
        <Link
          href="/tasks"
          className="inline-flex min-h-12 items-center rounded-lg font-semibold text-destructive underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Say k="today.late" args={[late]} />
        </Link>
      )}
    </div>
  );
}

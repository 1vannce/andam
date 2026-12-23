"use client";

import { ClockCountdownIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useId } from "react";
import { Bone, Skeleton } from "@/components/skeleton";
import { Say } from "@/components/say";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { addDays, dueSoon } from "@/lib/tasks";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type DueTask = { id: string; title: string; dueDate: string; subject: string | null };

// The next thing due, in the look's own color, and the late task that waited the longest. Shows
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
  // The one that waited the longest is named.
  const late = tasks
    .filter(({ dueDate }) => dueDate < now.date)
    .toSorted((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
  if (!next && late.length === 0) return null;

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
            {/* The link covers the whole card. The button look is on the words inside
                it, since a button clips what it draws outside itself. */}
            <Link href="/tasks" className="group inline-block outline-none after:absolute after:inset-0">
              <span
                className={cn(
                  buttonVariants({ variant: "gray" }),
                  // The card-wide link takes the pointer, so the look follows the link.
                  "group-hover:bg-[color-mix(in_oklch,var(--foreground)_8%,var(--muted))] motion-safe:group-active:scale-97",
                )}
              >
                <Say k="today.seeTasks" />
              </span>
            </Link>
          </div>
          <ClockCountdownIcon aria-hidden weight="duotone" className="size-8 shrink-0" />
        </section>
      )}
      {late.length > 0 && (
        <Link
          href="/tasks"
          className={cn(buttonVariants({ variant: "gray" }), WRAPPING, "text-left text-destructive")}
        >
          <span className="min-w-0 wrap-anywhere">
            <Say k="today.late" args={[late[0].title, late.length - 1]} />
          </span>
        </Link>
      )}
    </div>
  );
}

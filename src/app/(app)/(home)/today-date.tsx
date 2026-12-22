"use client";

import { Say } from "@/components/say";
import { classesOn, isReadable } from "@/lib/class-times";
import { useNow } from "@/lib/use-now";

// Today's date on this device. The line keeps its height until the day is known.
export function TodayDate() {
  const now = useNow();
  return (
    <p className="min-h-6 text-muted-foreground">
      {now && <Say k="today.date" args={[now.date]} />}
    </p>
  );
}

// "2 classes today, 1 task due." Nothing until the day is known: the line around it keeps
// its height. With no class times, or none today and one that cannot be read, it speaks only
// of tasks, since nobody can say that there are no classes. With nothing to count, it asks "Andam na ka?".
export function TodayCounts({
  subjects,
  dueDates,
}: {
  subjects: Parameters<typeof classesOn>[1];
  // When each unfinished task is due.
  dueDates: string[];
}) {
  const now = useNow();
  if (!now) return null;
  const due = dueDates.filter((date) => date === now.date).length;
  const classes = classesOn(now.day, subjects).length;
  const times = subjects.flatMap(({ schedule }) => schedule);
  if (classes > 0 || (times.length > 0 && times.every(isReadable))) {
    return <Say k="home.today" args={[classes, due]} />;
  }
  return due > 0 ? <Say k="home.todayTasks" args={[due]} /> : <Say k="home.question" />;
}

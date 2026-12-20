"use client";

import { Say } from "@/components/say";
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

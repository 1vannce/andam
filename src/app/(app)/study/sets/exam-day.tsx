"use client";

import { Say } from "@/components/say";
import { useNow } from "@/lib/use-now";

// The day of the exam and how long until then, as "Exam: Fri, Jan 8 · 14 days left".
export function ExamDay({ date }: { date: string }) {
  const now = useNow();
  return <Say k="sets.examOn" args={[date, now?.date, now && daysFrom(now.date, date)]} />;
}

// Both are "2026-12-31" days, read as UTC, where every day has 24 hours.
const daysFrom = (today: string, date: string) => (Date.parse(date) - Date.parse(today)) / 86_400_000;

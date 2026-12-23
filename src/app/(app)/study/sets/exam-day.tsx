"use client";

import { Say } from "@/components/say";
import { useNow } from "@/lib/use-now";

// The day of the exam, as "Exam: Fri, Jan 8".
export function ExamDay({ date }: { date: string }) {
  const now = useNow();
  return <Say k="sets.examOn" args={[date, now?.date]} />;
}

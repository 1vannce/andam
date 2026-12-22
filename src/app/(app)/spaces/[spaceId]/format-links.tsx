"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { draftKey, read, store } from "@/lib/device-store";
import { cn } from "@/lib/utils";

// Formats that fit this subject. Each opens its page with the subject already picked,
// unless a draft is waiting there: that one keeps the subject it was started for.
export function FormatLinks({
  userId,
  spaceId,
  formats,
}: {
  userId: string;
  spaceId: string;
  formats: { id: string; name: string }[];
}) {
  const pickSubject = (id: string) => {
    const started = ["details", "answer"].some((field) => read(draftKey(userId, id, field)));
    if (!started) store(draftKey(userId, id, "space"), spaceId);
  };
  return (
    <ul className="flex flex-wrap gap-3">
      {formats.map(({ id, name }) => (
        <li key={id} className="max-w-full">
          <Link
            href={`/fill/${id}`}
            onClick={() => pickSubject(id)}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-auto min-h-13 max-w-full py-2 whitespace-normal",
            )}
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

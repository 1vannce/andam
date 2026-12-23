"use client";

import { CaretRightIcon, FileTextIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { draftKey, read, store } from "@/lib/device-store";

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
    <ul className="grid gap-3 sm:grid-cols-2">
      {formats.map(({ id, name }) => (
        <li key={id} className="min-w-0">
          <Link
            href={`/fill/${id}`}
            onClick={() => pickSubject(id)}
            className="flex h-full min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
          >
            <FileTextIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 font-semibold break-words">{name}</span>
            <CaretRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

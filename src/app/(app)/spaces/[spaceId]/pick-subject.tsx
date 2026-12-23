"use client";

import type { ReactNode } from "react";
import { draftKey, read, store } from "@/lib/device-store";

// Picks the subject on a format's page before it opens, unless a draft is waiting there:
// that one keeps the subject it was started for.
export function pickSubject(userId: string, templateId: string, spaceId: string) {
  const started = ["details", "answer"].some((field) => read(draftKey(userId, templateId, field)));
  if (!started) store(draftKey(userId, templateId, "space"), spaceId);
}

// Every link to a format in here opens with this subject picked.
export function PickSubject({
  userId,
  spaceId,
  children,
}: {
  userId: string;
  spaceId: string;
  children: ReactNode;
}) {
  return (
    <div
      className="space-y-8"
      onClickCapture={(event) => {
        const link = (event.target as Element).closest('a[href^="/fill/"]');
        const id = link?.getAttribute("href")?.split("/")[2];
        if (id) pickSubject(userId, id, spaceId);
      }}
    >
      {children}
    </div>
  );
}

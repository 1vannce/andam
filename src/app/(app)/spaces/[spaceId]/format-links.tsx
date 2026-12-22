"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { draftKey, store } from "@/lib/device-store";
import { cn } from "@/lib/utils";

// Formats that fit this subject. Each opens its page with the subject already picked.
export function FormatLinks({
  userId,
  spaceId,
  formats,
}: {
  userId: string;
  spaceId: string;
  formats: { id: string; name: string }[];
}) {
  return (
    <ul className="flex flex-wrap gap-3">
      {formats.map(({ id, name }) => (
        <li key={id} className="max-w-full">
          <Link
            href={`/fill/${id}`}
            onClick={() => store(draftKey(userId, id, "space"), spaceId)}
            className={cn(buttonVariants({ variant: "outline" }), "h-auto max-w-full whitespace-normal")}
          >
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants, WRAPPING } from "@/components/ui/button";
import { draftKey, store } from "@/lib/device-store";
import { cn } from "@/lib/utils";

// Leads to a format's page with a study set's notes and files ticked. The tap is noted, so
// "What you will send" opens there once, and not again when that page is reloaded.
export function SendSetLink({
  userId,
  setId,
  href,
  children,
}: {
  userId: string;
  setId: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={() => store(draftKey(userId, setId, "send"), "1")}
      className={cn(buttonVariants({ variant: "outline" }), WRAPPING)}
    >
      {children}
    </Link>
  );
}

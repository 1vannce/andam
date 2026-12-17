"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// A link in the list side of `Panes`. It stands out while its page is open beside it.
export function PaneLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={usePathname() === href ? "page" : undefined}
      className={cn(
        "outline-none focus-visible:ring-3 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </Link>
  );
}

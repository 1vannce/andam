import { CaretLeftIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import type { ReactNode } from "react";

// Back to the list. Not needed on a laptop, where the list is beside the page.
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex min-h-12 items-center gap-1 rounded-lg px-2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring lg:hidden"
    >
      <CaretLeftIcon aria-hidden className="size-5" />
      {children}
    </Link>
  );
}

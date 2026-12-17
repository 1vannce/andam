"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// A list and the thing picked from it. On a laptop they sit side by side. Below that,
// one screen at a time: the list, or what was picked. Used in a layout, so the list
// keeps its place while the other side changes. Needs a `Suspense` around it.
// `stack` keeps the second part under the list when nothing is picked.
export function Panes({
  list,
  stack = false,
  children,
}: {
  list: ReactNode;
  stack?: boolean;
  children: ReactNode;
}) {
  const picked = useSelectedLayoutSegment() !== null;
  return (
    <div className="lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[21rem_minmax(0,1fr)] xl:gap-12">
      <div
        className={cn(
          // The small extra space keeps focus rings from being cut off.
          "space-y-8 lg:sticky lg:top-4 lg:-m-1 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:p-1",
          picked && "max-lg:hidden",
        )}
      >
        {list}
      </div>
      <div
        className={cn(
          "min-w-0",
          !picked && (stack ? "max-lg:mt-10" : "max-lg:hidden"),
        )}
      >
        {children}
      </div>
    </div>
  );
}

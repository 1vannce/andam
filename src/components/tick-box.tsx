import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// Only for marking something done, such as a task. A tap fills the box and draws the
// check (`.tick` in src/app/globals.css). Put it in a <label> with the title, so the
// whole row is the tap area, and add `in-has-checked:` classes to the title.
export function TickBox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <span className={cn("relative inline-grid size-6 shrink-0", className)}>
      <input
        type="checkbox"
        className="peer col-start-1 row-start-1 size-6 cursor-pointer appearance-none rounded-sm border-2 border-primary bg-card transition-colors outline-none checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50"
        {...props}
      />
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="tick pointer-events-none col-start-1 row-start-1 size-6 text-primary-foreground"
      >
        <path
          d="M6.5 12.5l3.5 3.5 7.5-8"
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

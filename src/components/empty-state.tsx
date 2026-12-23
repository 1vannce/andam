import type { ReactNode } from "react";
import { BUDDY_CARD, SheetBuddy } from "@/components/sheet-buddy";
import { cn } from "@/lib/utils";

// What an empty screen shows: the sheet character, what goes here, an example, and one
// button.
export function EmptyState({
  title,
  example,
  children,
}: {
  title: ReactNode;
  example: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        BUDDY_CARD,
        "flex flex-col items-center gap-4 bg-buddy-empty px-6 py-8 text-center",
      )}
    >
      <SheetBuddy pose="rest" className="size-44" />
      <div className="max-w-xl space-y-2">
        <p className="text-2xl font-bold">{title}</p>
        <p className="text-muted-foreground">{example}</p>
      </div>
      {/* As wide as the card on a phone. */}
      {children && <div className="flex w-full max-w-xs flex-col">{children}</div>}
    </div>
  );
}

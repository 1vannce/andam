import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";

// A closed card with a name and what is set there now. A tap opens what is inside, so a
// page shows its settings without showing every field of them.
export function FoldCard({
  title,
  value,
  open,
  level: Heading = "h2",
  children,
}: {
  title: ReactNode;
  value?: ReactNode;
  open?: boolean;
  level?: "h2" | "h3";
  children: ReactNode;
}) {
  return (
    <details open={open} className="group/fold rounded-xl border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <Heading className="font-semibold break-words">{title}</Heading>
          {value && <span className="block text-sm text-muted-foreground">{value}</span>}
        </span>
        <CaretDownIcon aria-hidden className="size-5 shrink-0 group-open/fold:rotate-180" />
      </summary>
      <div className="px-4 pt-1 pb-4">{children}</div>
    </details>
  );
}

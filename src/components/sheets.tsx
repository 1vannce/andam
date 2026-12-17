import { cn } from "@/lib/utils";

// The mark: loose sheets squared into one ready stack. With `animate` they start
// scattered and settle once. The motion is in globals.css, under "sheets".
export function Sheets({
  className,
  animate = false,
}: {
  className?: string;
  animate?: boolean;
}) {
  return (
    <svg
      viewBox="9 8 48 48"
      aria-hidden
      className={cn("overflow-visible", animate && "sheets", className)}
    >
      <rect x="21" y="8" width="34" height="42" rx="5" opacity="0.35" fill="currentColor" />
      <rect x="15" y="11" width="34" height="42" rx="5" opacity="0.6" fill="currentColor" />
      <g>
        <rect x="9" y="14" width="34" height="42" rx="5" fill="currentColor" />
        <path
          d="M18 36l6 6 11-13"
          pathLength="1"
          fill="none"
          stroke="var(--sheets-check, var(--background))"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

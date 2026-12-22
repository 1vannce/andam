import type { ReactNode } from "react";
import { Paper } from "@/components/paper";
import { Say } from "@/components/say";
import { cn } from "@/lib/utils";

// What a page shows while its data loads: soft shapes in the place of the real parts.
// The timing is all CSS (`.skeleton` in src/app/globals.css), so it works before React
// starts: nothing for the first 300 ms, so a fast load does not flicker, then the
// shapes with a slow shine, and after 4 s one line that it is still loading.
// Corners follow the design guide: 6 for lines, 8 for paper, 12 for fields, 16 for cards.
export function Skeleton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={cn("skeleton space-y-4", className)}>
      <span className="sr-only">
        <Say k="common.loading" />
      </span>
      <div aria-hidden className="space-y-8">
        {children}
      </div>
      <p className="skeleton-late text-muted-foreground">
        <Say k="common.stillLoading" />
      </p>
    </div>
  );
}

// Two tiles side by side on a phone, up to four on a laptop.
export const TILES = "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4";
// Bigger tiles from 768 px, as many as fit. Goes after `TILES`.
export const LARGE_TILES =
  "md:grid-cols-[repeat(auto-fill,minmax(17.5rem,1fr))] md:gap-4 xl:grid-cols-[repeat(auto-fill,minmax(17.5rem,1fr))]";

// One shape, such as a line of text. The caller sets its size.
export function Bone({ className }: { className?: string }) {
  return <div className={cn("bone h-5 rounded-sm bg-muted", className)} />;
}

// Lines of text are not all the same length.
const WIDTHS = ["w-3/5", "w-2/5", "w-1/2", "w-2/3"];
const many = (count: number) => Array.from({ length: count }, (_, i) => i);

// A page title, and the line under it when the page has one.
export function TitleBones({ line = false }: { line?: boolean }) {
  return (
    <div className="space-y-2">
      <Bone className="h-10 w-48 max-w-full" />
      {line && <Bone className="w-72 max-w-full" />}
    </div>
  );
}

// Formats: an icon, a name and its parts. `className` sets the columns.
export function FormatBones({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={className}>
      {many(count).map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 pr-8"
        >
          <Bone className="size-12 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className={WIDTHS[i % WIDTHS.length]} />
            <Bone className="h-4 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Saved work, as on Study and Saved work: a colored top, then the title and the subject.
// The color is not known yet, so the top is gray. `className` sets the columns.
export function WorkBones({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-3", className)}>
      {many(count).map((i) => (
        <div key={i} className="overflow-hidden rounded-xl border border-border bg-card">
          <Bone className="h-13 rounded-none" />
          <div className="space-y-2 px-4 pt-3 pb-4">
            <Bone className={WIDTHS[i % WIDTHS.length]} />
            <Bone className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Cards in one column, as on Tasks.
export function CardBones({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {many(count).map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className={cn("h-7", WIDTHS[i % WIDTHS.length])} />
            <Bone className="h-4 w-4/5" />
          </div>
          <Bone className="size-6 shrink-0" />
        </div>
      ))}
    </div>
  );
}

// Tiles, as tall as those in src/components/subject-tiles.tsx. The colors are not known
// yet, so these are plain cards.
export function TileBones({
  count = 4,
  large = false,
  className,
}: {
  count?: number;
  large?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(TILES, large && LARGE_TILES, className)}>
      {many(count).map((i) => (
        <div
          key={i}
          className={cn(
            "flex min-h-34 flex-col justify-between rounded-xl border-2 border-border bg-card p-3",
            large && "md:min-h-42",
          )}
        >
          <Bone className="size-10 rounded-lg" />
          <div className="space-y-2">
            <Bone className={WIDTHS[i % WIDTHS.length]} />
            <Bone className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Rows with a line between them, as in Saved work, Spaces and Tasks. `sub` adds the
// smaller line under each title, and `end` the button or field at the end of a row.
export function RowBones({
  count = 4,
  sub = false,
  end = false,
}: {
  count?: number;
  sub?: boolean;
  end?: boolean;
}) {
  return (
    <div className="divide-y divide-border border-y border-border">
      {many(count).map((i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className={cn("h-7", WIDTHS[i % WIDTHS.length])} />
            {sub && <Bone className="h-4 w-1/3" />}
          </div>
          {end && <Bone className="h-13 w-28 shrink-0 rounded-lg" />}
        </div>
      ))}
    </div>
  );
}

// A field with its label above it.
export function FieldBones({ tall = false }: { tall?: boolean }) {
  return (
    <div className="space-y-2">
      <Bone className="w-32" />
      <Bone className={cn("rounded-lg", tall ? "h-40" : "h-13")} />
    </div>
  );
}

// A button.
export function ButtonBone({ className }: { className?: string }) {
  return <Bone className={cn("h-13 w-32 rounded-lg", className)} />;
}

// A section: its heading, then what is in it.
export function SectionBones({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4">
      <Bone className="h-7 w-40" />
      {children}
    </div>
  );
}

// A format as paper: its header, then each part's heading and lines.
export function PaperBones({ parts = 3 }: { parts?: number }) {
  return (
    <Paper className="space-y-6">
      <div className="flex flex-col items-center gap-2">
        <Bone className="h-6 w-1/2" />
        <Bone className="h-4 w-1/3" />
      </div>
      {many(parts).map((i) => (
        <div key={i} className="space-y-2">
          <Bone className="h-6 w-40 max-w-full" />
          <Bone className="w-full" />
          <Bone className="w-11/12" />
          <Bone className="w-3/4" />
        </div>
      ))}
    </Paper>
  );
}

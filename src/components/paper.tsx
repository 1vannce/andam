import type { ReactNode } from "react";
import type { BlankKind } from "@/lib/template-sections";
import type { PlainKey } from "@/lib/text";
import { cn } from "@/lib/utils";

// A format or saved work, drawn as a white sheet with a folded corner on a tinted desk.
// The sheet stays white in every look, since that is what prints. See `.paper` in
// src/app/globals.css.
// `as` is the sheet's own element, such as a list of parts.
export function Paper({
  as: Sheet = "div",
  className,
  children,
}: {
  as?: "div" | "ol";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="desk rounded-md p-2 sm:p-6">
      <Sheet
        className={cn("paper dog-ear rounded-md border border-border p-4 shadow-sm sm:p-8", className)}
      >
        {children}
      </Sheet>
    </div>
  );
}

// The dashed box of a part left blank, in the color of its kind: blue for saved
// details, yellow for her files, red for her own results. Only inside `Paper`.
export const BLANK_BOX: Record<BlankKind, string> = {
  saved: "border-blank-saved-line bg-blank-saved",
  file: "border-blank-file-line bg-blank-file",
  result: "border-blank-result-line bg-blank-result",
};

// What each part the AI leaves blank means for the user.
export const BLANK_NOTES: Record<BlankKind, PlainKey> = {
  saved: "fill.blankSaved",
  file: "fill.blankFile",
  result: "fill.blankResult",
};

// One part of a format, on a `Paper` that is a list. A part the AI leaves blank is a box.
// `action` is a button beside the heading.
export function PaperPart({
  number,
  title,
  blank,
  action,
  children,
}: {
  number: number;
  title: string;
  blank?: BlankKind;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li
      className={cn(
        "flex items-start justify-between gap-3 px-4 py-3",
        blank && `rounded-md border-2 border-dashed ${BLANK_BOX[blank]}`,
      )}
    >
      <div className="min-w-0 wrap-anywhere">
        <span className="font-semibold">
          {number}. {title}
        </span>
        <span className="block text-muted-foreground">{children}</span>
      </div>
      {action}
    </li>
  );
}

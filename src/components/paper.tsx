import type { ReactNode } from "react";
import type { BlankKind } from "@/lib/template-sections";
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

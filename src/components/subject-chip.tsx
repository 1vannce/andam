import { createElement } from "react";
import { INK, type SubjectColor } from "@/lib/subject-colors";
import { subjectIcon } from "@/lib/subject-icons";
import { cn } from "@/lib/utils";

// A subject's icon on a tint of its color, or on colored paper, dark on a white wash. The
// name is always beside it, so nothing depends on seeing it. No color gives a gray one.
export function SubjectChip({ name, color }: { name: string; color: SubjectColor | null }) {
  return (
    <span
      aria-hidden
      className={cn(
        "subject-chip flex size-10 shrink-0 items-center justify-center rounded-lg",
        color ? INK[color] : "text-muted-foreground",
      )}
    >
      {createElement(subjectIcon(name), { weight: "duotone", className: "size-6" })}
    </span>
  );
}

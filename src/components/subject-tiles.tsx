import Link from "next/link";
import { Say } from "@/components/say";
import { TILES } from "@/components/skeleton";
import { SubjectChip } from "@/components/subject-chip";
import type { SubjectColor } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";

export type SubjectTile = {
  id: string;
  name: string;
  color: SubjectColor | null;
  // How many saved works and files it holds.
  saved: number;
};

// Subjects as cards. Not papers, so no folded corner. `className` can change the columns.
export function SubjectTiles({
  subjects,
  className,
}: {
  subjects: SubjectTile[];
  className?: string;
}) {
  return (
    <ul className={cn(TILES, className)}>
      {subjects.map(({ id, name, color, saved }) => (
        <li
          key={id}
          className="relative flex min-w-0 flex-col gap-2 rounded-xl border-2 border-border bg-card p-3 hover:border-input has-focus-visible:ring-3 has-focus-visible:ring-ring has-[a:active]:bg-muted"
        >
          <SubjectChip name={name} color={color} />
          {/* The link covers the whole card, and only the name is read out as the link. */}
          <Link
            href={`/spaces/${id}`}
            className="text-sm font-semibold break-words outline-none after:absolute after:inset-0 sm:text-base"
          >
            {name}
          </Link>
          <p className="text-sm text-muted-foreground">
            <Say k="spaces.savedCount" args={[saved]} />
          </p>
        </li>
      ))}
    </ul>
  );
}

import Link from "next/link";
import { Say } from "@/components/say";
import { LARGE_TILES, TILES } from "@/components/skeleton";
import { SubjectChip } from "@/components/subject-chip";
import { paper, type SubjectColor } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";

export type SubjectTile = {
  id: string;
  name: string;
  color: SubjectColor | null;
  // How many saved works and files it holds.
  saved: number;
};

// Subjects as cards of colored paper. They hold work and are not a sheet of it, so no
// folded corner. `large` is for their own page, where a laptop has room for bigger ones.
// `className` can change the columns.
export function SubjectTiles({
  subjects,
  large = false,
  className,
}: {
  subjects: SubjectTile[];
  large?: boolean;
  className?: string;
}) {
  return (
    <ul className={cn(TILES, large && LARGE_TILES, className)}>
      {subjects.map(({ id, name, color, saved }) => (
        <li
          key={id}
          className={cn(
            paper(color),
            "flex min-w-0 flex-col justify-between gap-4 p-4",
            large && "md:min-h-42 md:gap-8",
          )}
        >
          <SubjectChip name={name} color={color} />
          <div className="space-y-1">
            {/* The link covers the whole card, and only the name is read out as the link. */}
            <Link
              href={`/spaces/${id}`}
              className={cn(
                "block font-bold break-words outline-none after:absolute after:inset-0",
                large && "md:text-xl",
              )}
            >
              {name}
            </Link>
            <p className="text-sm text-muted-foreground">
              <Say k="spaces.savedCount" args={[saved]} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

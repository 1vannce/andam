import { FileTextIcon } from "@phosphor-icons/react/ssr";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { paperTop, TOP_CORNER, type SubjectColor } from "@/lib/subject-colors";
import { cn } from "@/lib/utils";

// Saved work, newest first, with the name and color of its Space.
export const listWork = (tx: Tx) =>
  tx
    .select({ id: items.id, title: items.title, space: spaces.name, color: spaces.color })
    .from(items)
    .leftJoin(spaces, eq(items.spaceId, spaces.id))
    .where(eq(items.kind, "work"))
    .orderBy(desc(items.updatedAt))
    .$dynamic();

// A saved work is a paper, so its card has a dog-ear. The top has the color of its
// subject, as on Study, and is gray with no subject or color. `className` sets the columns.
export function WorkCards({
  rows,
  className,
}: {
  rows: { id: string; title: string; space?: string | null; color: SubjectColor | null }[];
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-3", className)}>
      {rows.map(({ id, title, space, color }) => (
        <li key={id} className="min-w-0">
          <Link
            href={`/items/${id}`}
            className={cn(
              TOP_CORNER,
              "block h-full rounded-xl border border-border bg-card outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted",
            )}
          >
            <span aria-hidden className={cn(paperTop(color), "rounded-t-xl")}>
              <FileTextIcon weight="duotone" className="size-7" />
            </span>
            <span className="block space-y-1 px-4 pt-3 pb-4">
              <span className="block font-semibold break-words">{title}</span>
              {space && (
                <span className="block text-sm break-words text-muted-foreground">{space}</span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

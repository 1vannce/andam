import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";
import { cn } from "@/lib/utils";

// Saved work, newest first, with the name of its Space.
export const listWork = (tx: Tx) =>
  tx
    .select({ id: items.id, title: items.title, space: spaces.name })
    .from(items)
    .leftJoin(spaces, eq(items.spaceId, spaces.id))
    .where(eq(items.kind, "work"))
    .orderBy(desc(items.updatedAt))
    .$dynamic();

// A saved work is a paper, so its card has a dog-ear. `className` sets the columns.
export function WorkCards({
  rows,
  className,
}: {
  rows: { id: string; title: string; space?: string | null }[];
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-3", className)}>
      {rows.map(({ id, title, space }) => (
        <li key={id} className="min-w-0">
          <Link
            href={`/items/${id}`}
            className="dog-ear block h-full rounded-xl border border-border bg-card p-4 pr-6 outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"
          >
            <span className="block text-xl leading-snug font-semibold break-words">{title}</span>
            {space && <span className="block break-words text-muted-foreground">{space}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

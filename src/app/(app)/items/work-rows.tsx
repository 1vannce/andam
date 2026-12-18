import { desc, eq } from "drizzle-orm";
import { PaneLink } from "@/components/pane-link";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";

// Saved work, newest first, with the name of its Space.
export const listWork = (tx: Tx) =>
  tx
    .select({ id: items.id, title: items.title, space: spaces.name })
    .from(items)
    .leftJoin(spaces, eq(items.spaceId, spaces.id))
    .where(eq(items.kind, "work"))
    .orderBy(desc(items.updatedAt))
    .$dynamic();

export function WorkRows({
  rows,
}: {
  rows: { id: string; title: string; space?: string | null }[];
}) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {rows.map(({ id, title, space }) => (
        <li key={id}>
          <PaneLink
            href={`/items/${id}`}
            className="block min-h-11 rounded-lg px-2 py-3 hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
          >
            <span className="block text-xl leading-snug font-semibold break-words">
              {title}
            </span>
            {space && <span className="block break-words opacity-80">{space}</span>}
          </PaneLink>
        </li>
      ))}
    </ul>
  );
}

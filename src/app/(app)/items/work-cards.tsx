import { FileTextIcon } from "@phosphor-icons/react/ssr";
import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { Say } from "@/components/say";
import type { Tx } from "@/db/as-user";
import { items, spaces, templates } from "@/db/schema";
import { paperTop, TOP_CORNER, type SubjectColor } from "@/lib/subject-colors";
import { OWN_KIND } from "@/lib/template-sections";
import { cn } from "@/lib/utils";
import { NOTE_KIND } from "@/lib/work";

const kind = sql<string | null>`${items.content}->>'templateKind'`;

// The name of the format a work was made with: the one kept when it was saved, else the
// user's format of the same kind. Their own formats all share a kind, so work saved
// before the name was kept has none.
export const formatName = sql<string | null>`coalesce(${items.content}->>'formatName', (
  select f.name from ${templates} f
  where f.kind = ${items.content}->>'templateKind' and f.kind <> ${OWN_KIND}
  limit 1))`;

// Saved work, newest first, with what kind it is and the name and color of its Space.
export const listWork = (tx: Tx) =>
  tx
    .select({
      id: items.id,
      title: items.title,
      kind,
      format: formatName,
      space: spaces.name,
      color: spaces.color,
    })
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
  rows: {
    id: string;
    title: string;
    kind: string | null;
    format: string | null;
    space?: string | null;
    color: SubjectColor | null;
  }[];
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-3", className)}>
      {rows.map(({ id, title, kind, format, space, color }) => (
        <li key={id} className="min-w-0">
          <Link
            href={`/items/${id}`}
            className={cn(
              TOP_CORNER,
              "flex h-full flex-col rounded-xl border border-border bg-card outline-none hover:border-input focus-visible:ring-3 focus-visible:ring-ring active:bg-muted",
            )}
          >
            <span className="block space-y-1 px-4 pt-3 pb-4">
              <span className="block font-semibold break-words">{title}</span>
              {space && (
                <span className="block text-sm break-words text-muted-foreground">{space}</span>
              )}
            </span>
            {/* Drawn above the title, but after it here, so the link's name starts with the title. */}
            <span className={cn(paperTop(color), "order-first justify-start rounded-t-xl")}>
              <FileTextIcon aria-hidden weight="duotone" className="size-7 shrink-0" />
              <span className="min-w-0 text-sm font-semibold break-words">
                {kind === NOTE_KIND ? <Say k="note.text" /> : format}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

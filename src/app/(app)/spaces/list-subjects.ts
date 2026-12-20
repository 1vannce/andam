import { asc, count } from "drizzle-orm";
import type { Tx } from "@/db/as-user";
import { items, spaces } from "@/db/schema";

// The user's subjects by name, each with how many saved works and files it holds.
export async function listSubjects(tx: Tx) {
  const all = await tx.query.spaces.findMany({
    columns: { id: true, name: true, archivedAt: true, color: true },
    orderBy: asc(spaces.name),
  });
  const counts = await tx
    .select({ spaceId: items.spaceId, saved: count() })
    .from(items)
    .groupBy(items.spaceId);
  const tiles = all.map(({ id, name, color, archivedAt }) => ({
    id,
    name,
    color,
    archived: archivedAt !== null,
    saved: counts.find(({ spaceId }) => spaceId === id)?.saved ?? 0,
  }));
  return {
    active: tiles.filter(({ archived }) => !archived),
    archived: tiles.filter(({ archived }) => archived),
  };
}

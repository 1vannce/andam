import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// The connection belongs to the database owner, who skips row level security.
// This gives that up for the rest of the transaction. The `true` arguments make
// each setting end with the transaction, so a pooled connection never keeps it.
export async function switchToUser(tx: Tx, userId: string): Promise<void> {
  const claims = JSON.stringify({ sub: userId, role: "authenticated" });
  await tx.execute(sql`
    select
      set_config('request.jwt.claims', ${claims}, true),
      set_config('request.jwt.claim.sub', ${userId}, true),
      set_config('role', 'authenticated', true)
  `);
}

// Runs `query` with row level security on, as one user.
// App code calls `queryAsUser` in ./index, which takes the ID from the session.
export function asUser<T>(
  db: Db,
  userId: string,
  query: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await switchToUser(tx, userId);
    return query(tx);
  });
}

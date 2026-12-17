import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import type { Db } from "./as-user";
import * as schema from "./schema";

// Every table in the schema file, so a table added later is exported too.
const tables = Object.values(schema).filter((value) => is(value, PgTable));

// Reads all rows of all users as the database owner, from one point in time.
export function readAllRows(db: Db): Promise<Record<string, unknown[]>> {
  return db.transaction(
    async (tx) => {
      const rows: Record<string, unknown[]> = {};
      for (const table of tables) {
        rows[getTableName(table)] = await tx.select().from(table as PgTable);
      }
      return rows;
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

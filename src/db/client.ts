import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { requireSsl } from "./require-ssl";
import * as schema from "./schema";

// Connects as the database owner. Shared by the app and the scripts.
export function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  // The transaction pooler does not support prepared statements.
  const client = postgres(requireSsl(url), { prepare: false, idle_timeout: 20 });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}

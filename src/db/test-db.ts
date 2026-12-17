import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "./as-user";
import * as schema from "./schema";

// The parts of a Supabase database that the migrations rely on. The default
// privileges are the widest Supabase uses, so tests prove the migrations close them.
const SUPABASE_SETUP = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public
    grant all on tables to anon, authenticated, service_role;
`;

// A throwaway in-memory database with the real migrations applied.
export async function createTestDb() {
  const client = new PGlite();
  await client.exec(SUPABASE_SETUP);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return { db: db as Db, close: () => client.close() };
}

export async function addUser(db: Db, email: string) {
  const id = randomUUID();
  await db.execute(
    sql`insert into auth.users (id, email) values (${id}, ${email})`,
  );
  return { id, email };
}

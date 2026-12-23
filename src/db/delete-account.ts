import { and, eq, gte, lt, or, sql } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";
import { normalizeEmail } from "../lib/allowlist";
import type { Db } from "./as-user";
import { aiPastRequests, aiRequests, starterData } from "./schema";

// Deleting an account. A user cannot do this through row level security, so it runs as the
// database owner. App code reaches it through src/db/index.ts, which takes the user from
// the session.

// Whether the app's own connection may delete an account at all. Asked before any file is
// deleted, so a database that refuses never leaves an account with its files gone.
export const canDeleteAccounts = (db: Db): Promise<boolean> =>
  db.transaction(async (tx) => {
    const [row] = await tx
      .select({ may: sql<boolean>`has_table_privilege('auth.users', 'delete')` })
      .from(sql`(select 1) as one`);
    return row.may;
  });

// Deletes the account. Every table with an `owner_id` points at it with "on delete cascade",
// so its rows go too, in the same transaction. Files are not rows of the app: delete them
// first, with `removeEveryFile` in src/lib/uploads.ts.
export const removeAccount = (db: Db, user: { id: string; email: string }): Promise<void> =>
  db.transaction(async (tx) => {
    // The account's end would only clear `claimed_by`, and keep the name and subjects in it.
    await tx
      .delete(starterData)
      .where(or(eq(starterData.claimedBy, user.id), eq(starterData.email, normalizeEmail(user.email))));
    // Today's AI answers still count toward the app's daily total, with nothing about whose they
    // were. Two days cover today in any time zone.
    const recent = sql`now() - interval '2 days'`;
    await tx.delete(aiPastRequests).where(lt(aiPastRequests.createdAt, recent));
    const answers = await tx
      .select({ action: aiRequests.action, createdAt: aiRequests.createdAt })
      .from(aiRequests)
      .where(and(eq(aiRequests.ownerId, user.id), gte(aiRequests.createdAt, recent)));
    if (answers.length > 0) await tx.insert(aiPastRequests).values(answers);
    await tx.delete(authUsers).where(eq(authUsers.id, user.id));
  });

-- The app adds a turn as the database owner, in src/db/ai-turns.ts. So users need only to
-- read their own rows. Before this, any signed-in Google account, even one the app refused,
-- could add rows through the Data API and use up the day's AI answers.
-- Taking INSERT from the table also takes the INSERT on owner_id from 0009_ai_requests_grants.sql.
REVOKE INSERT ON TABLE "ai_requests" FROM "authenticated";--> statement-breakpoint
DROP POLICY "ai_requests_insert_own" ON "ai_requests" CASCADE;

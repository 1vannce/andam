-- As in 0001_grants.sql: start from nothing, then add only what the app needs.
REVOKE ALL ON TABLE "items" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "items" TO "authenticated";--> statement-breakpoint
-- A profile proves that the app let its user in, and 0004_uploads.sql relies on that.
-- So only the app may add one, as the database owner. See setUpAccount in src/db/starter-data.ts.
REVOKE INSERT ON TABLE "profiles" FROM "authenticated";

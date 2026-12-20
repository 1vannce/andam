-- As in 0001_grants.sql: start from nothing, then add only what the app needs.
-- No UPDATE or DELETE, so a user cannot undo a used turn of the daily AI limit, and
-- INSERT only on owner_id, so the time of a turn is always the database's own.
REVOKE ALL ON TABLE "ai_requests" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT SELECT ON TABLE "ai_requests" TO "authenticated";--> statement-breakpoint
GRANT INSERT ("owner_id") ON TABLE "ai_requests" TO "authenticated";

-- As in 0001_grants.sql: start from nothing, then add only what the app needs.
-- No UPDATE or DELETE, so a user cannot undo a used turn of the daily AI limit.
REVOKE ALL ON TABLE "ai_requests" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "ai_requests" TO "authenticated";

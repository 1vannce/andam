-- Supabase's default privileges can leave TRUNCATE, REFERENCES and TRIGGER on new tables
-- even with automatic exposure off, and TRUNCATE skips row level security.
-- So start from nothing, then add only what the app needs.
REVOKE ALL ON TABLE "profiles", "spaces", "templates", "tasks", "starter_data" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "profiles", "spaces", "templates", "tasks" TO "authenticated";

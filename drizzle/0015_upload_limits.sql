CREATE TABLE "upload_limits" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"max_bytes" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "upload_limits_max_bytes_allowed" CHECK ("upload_limits"."max_bytes" >= 0)
);
--> statement-breakpoint
ALTER TABLE "upload_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "upload_limits" ADD CONSTRAINT "upload_limits_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- As in 0013_invites_grants.sql: only the database owner can reach the table, so nobody can
-- read or change a limit.
REVOKE ALL ON TABLE "upload_limits" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
-- The signed-in user's own limit in bytes: 30 MB, unless they have a row. It runs as the
-- owner, since users cannot read the table, and takes no user ID, so it tells nobody
-- another person's. The same 30 MB is in src/lib/files.ts, and a test compares them.
CREATE FUNCTION "public"."upload_limit"() RETURNS bigint
	LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
	AS $$
		SELECT coalesce(
			(SELECT "max_bytes" FROM "public"."upload_limits" WHERE "owner_id" = (select auth.uid())),
			30 * 1024 * 1024
		)
	$$;--> statement-breakpoint
-- The bytes in the signed-in user's own folder. It runs as the user, so the read rule of the
-- bucket applies. It is a function because a rule on a table cannot read that same table.
-- Storage writes the size after a file has arrived.
CREATE FUNCTION "public"."uploads_used"() RETURNS bigint
	LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
	AS $$
		SELECT coalesce(sum(("metadata"->>'size')::bigint), 0)::bigint
		FROM "storage"."objects"
		WHERE "bucket_id" = 'uploads'
			AND (storage.foldername("name"))[1] = (select auth.uid())::text
	$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."upload_limit"(), "public"."uploads_used"() FROM PUBLIC, "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."upload_limit"(), "public"."uploads_used"() TO "authenticated";--> statement-breakpoint
-- The rules of 0004_uploads.sql, and room left. The size of the new file is not known yet
-- when these run, so a file can still go past the limit. After that no more can be added.
-- Replacing a file needs room too, or small files could be swapped for big ones.
ALTER POLICY "uploads_insert_own" ON "storage"."objects" WITH CHECK (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
	AND (select "public"."uploads_used"()) < (select "public"."upload_limit"())
);--> statement-breakpoint
ALTER POLICY "uploads_update_own" ON "storage"."objects" WITH CHECK (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
	AND (select "public"."uploads_used"()) < (select "public"."upload_limit"())
);

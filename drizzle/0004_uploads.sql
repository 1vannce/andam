-- A private bucket for uploads, 25 MB per file. This fails if a bucket with this name
-- already exists, so one made by hand with other settings is never reused by accident.
-- Storage compares the type the browser sends. It does not look inside the file.
INSERT INTO "storage"."buckets" ("id", "name", "public", "file_size_limit", "allowed_mime_types")
VALUES ('uploads', 'uploads', false, 25 * 1024 * 1024, ARRAY[
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/gif',
	'image/heic',
	'image/heif',
	'application/pdf',
	'application/msword',
	'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	'application/vnd.ms-powerpoint',
	'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]);--> statement-breakpoint
-- Each user reaches only the folder named with their own ID. The allowlist lives in the
-- app, and anyone with a Google account can sign in to Supabase Auth and call Storage
-- directly. So every rule also needs a profile, which only the app can add, after the
-- allowlist check.
CREATE POLICY "uploads_select_own" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
);--> statement-breakpoint
CREATE POLICY "uploads_insert_own" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
);--> statement-breakpoint
CREATE POLICY "uploads_update_own" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
) WITH CHECK (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
);--> statement-breakpoint
CREATE POLICY "uploads_delete_own" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (
	"bucket_id" = 'uploads'
	AND (storage.foldername("name"))[1] = (select auth.uid())::text
	AND EXISTS (SELECT 1 FROM "public"."profiles" WHERE "profiles"."owner_id" = (select auth.uid()))
);

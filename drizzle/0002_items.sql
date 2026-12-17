CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"space_id" uuid,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"content" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"file_path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_file_path_key" UNIQUE("file_path"),
	CONSTRAINT "items_kind_allowed" CHECK ("items"."kind" in ('work', 'file')),
	CONSTRAINT "items_file_has_path" CHECK (("items"."kind" = 'file') = ("items"."file_path" is not null)),
	CONSTRAINT "items_file_path_own_folder" CHECK (starts_with("items"."file_path", "items"."owner_id"::text || '/'))
);
--> statement-breakpoint
ALTER TABLE "items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_space_owner_fk" FOREIGN KEY ("space_id","owner_id") REFERENCES "public"."spaces"("id","owner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "items_owner_id_idx" ON "items" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "items_space_id_idx" ON "items" USING btree ("space_id");--> statement-breakpoint
CREATE POLICY "items_select_own" ON "items" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("items"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "items_insert_own" ON "items" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("items"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "items_update_own" ON "items" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("items"."owner_id" = (select auth.uid())) WITH CHECK ("items"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "items_delete_own" ON "items" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("items"."owner_id" = (select auth.uid()));
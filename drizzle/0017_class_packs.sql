CREATE TABLE "class_packs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"formats" jsonb NOT NULL,
	"joined" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_packs_code_key" UNIQUE("code"),
	CONSTRAINT "class_packs_code_normalized" CHECK ("class_packs"."code" ~ '^[A-Z0-9]{10}$'),
	CONSTRAINT "class_packs_formats_array" CHECK (jsonb_typeof("class_packs"."formats") = 'array' and jsonb_array_length("class_packs"."formats") between 1 and 20)
);
--> statement-breakpoint
ALTER TABLE "class_packs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "pack_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "class_packs" ADD CONSTRAINT "class_packs_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "class_packs_owner_id_idx" ON "class_packs" USING btree ("owner_id");--> statement-breakpoint
CREATE POLICY "class_packs_select_own" ON "class_packs" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("class_packs"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "class_packs_insert_own" ON "class_packs" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("class_packs"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "class_packs_delete_own" ON "class_packs" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("class_packs"."owner_id" = (select auth.uid()));--> statement-breakpoint
-- As in 0001_grants.sql: start from nothing. No update, since only the database owner counts
-- who joined.
REVOKE ALL ON TABLE "class_packs" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "class_packs" TO "authenticated";

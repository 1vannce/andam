-- First, since the links below need it.
ALTER TABLE "items" ADD CONSTRAINT "items_id_owner_id_key" UNIQUE("id","owner_id");--> statement-breakpoint
CREATE TABLE "study_set_items" (
	"owner_id" uuid NOT NULL,
	"set_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_set_items_pk" PRIMARY KEY("set_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "study_set_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "study_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"space_id" uuid,
	"title" text NOT NULL,
	"exam_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_sets_id_owner_id_key" UNIQUE("id","owner_id")
);
--> statement-breakpoint
ALTER TABLE "study_sets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "study_set_items" ADD CONSTRAINT "study_set_items_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_set_items" ADD CONSTRAINT "study_set_items_set_owner_fk" FOREIGN KEY ("set_id","owner_id") REFERENCES "public"."study_sets"("id","owner_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_set_items" ADD CONSTRAINT "study_set_items_item_owner_fk" FOREIGN KEY ("item_id","owner_id") REFERENCES "public"."items"("id","owner_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sets" ADD CONSTRAINT "study_sets_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sets" ADD CONSTRAINT "study_sets_space_owner_fk" FOREIGN KEY ("space_id","owner_id") REFERENCES "public"."spaces"("id","owner_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "study_set_items_owner_id_idx" ON "study_set_items" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "study_set_items_item_id_idx" ON "study_set_items" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "study_sets_owner_id_idx" ON "study_sets" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "study_sets_space_id_idx" ON "study_sets" USING btree ("space_id");--> statement-breakpoint
CREATE POLICY "study_set_items_select_own" ON "study_set_items" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("study_set_items"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "study_set_items_insert_own" ON "study_set_items" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("study_set_items"."owner_id" = (select auth.uid()) and exists (select 1 from "public"."profiles" where "profiles"."owner_id" = (select auth.uid())));--> statement-breakpoint
CREATE POLICY "study_set_items_update_own" ON "study_set_items" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("study_set_items"."owner_id" = (select auth.uid())) WITH CHECK ("study_set_items"."owner_id" = (select auth.uid()) and exists (select 1 from "public"."profiles" where "profiles"."owner_id" = (select auth.uid())));--> statement-breakpoint
CREATE POLICY "study_set_items_delete_own" ON "study_set_items" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("study_set_items"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "study_sets_select_own" ON "study_sets" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("study_sets"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "study_sets_insert_own" ON "study_sets" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("study_sets"."owner_id" = (select auth.uid()) and exists (select 1 from "public"."profiles" where "profiles"."owner_id" = (select auth.uid())));--> statement-breakpoint
CREATE POLICY "study_sets_update_own" ON "study_sets" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("study_sets"."owner_id" = (select auth.uid())) WITH CHECK ("study_sets"."owner_id" = (select auth.uid()) and exists (select 1 from "public"."profiles" where "profiles"."owner_id" = (select auth.uid())));--> statement-breakpoint
CREATE POLICY "study_sets_delete_own" ON "study_sets" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("study_sets"."owner_id" = (select auth.uid()));--> statement-breakpoint
-- As in 0001_grants.sql: start from nothing, then only what the app needs.
REVOKE ALL ON TABLE "study_sets", "study_set_items" FROM "anon", "authenticated", "service_role";--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "study_sets", "study_set_items" TO "authenticated";

CREATE TABLE "profiles" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"name" text,
	"theme" text DEFAULT 'black-and-white' NOT NULL,
	"mode" text DEFAULT 'system' NOT NULL,
	"welcome_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_theme_allowed" CHECK ("profiles"."theme" in ('pink', 'black-and-white', 'lavender', 'green')),
	CONSTRAINT "profiles_mode_allowed" CHECK ("profiles"."mode" in ('light', 'dark', 'system'))
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "spaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'subject' NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spaces_id_owner_id_key" UNIQUE("id","owner_id")
);
--> statement-breakpoint
ALTER TABLE "spaces" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "starter_data" (
	"email" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"claimed_by" uuid,
	"claimed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "starter_data_email_normalized" CHECK ("starter_data"."email" = lower(btrim("starter_data"."email")))
);
--> statement-breakpoint
ALTER TABLE "starter_data" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"space_id" uuid,
	"title" text NOT NULL,
	"due_date" date,
	"status" text DEFAULT 'todo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasks_status_allowed" CHECK ("tasks"."status" in ('todo', 'doing', 'done'))
);
--> statement-breakpoint
ALTER TABLE "tasks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"sections" jsonb NOT NULL,
	"rules" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spaces" ADD CONSTRAINT "spaces_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "starter_data" ADD CONSTRAINT "starter_data_claimed_by_users_id_fk" FOREIGN KEY ("claimed_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_space_owner_fk" FOREIGN KEY ("space_id","owner_id") REFERENCES "public"."spaces"("id","owner_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spaces_owner_id_idx" ON "spaces" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "tasks_owner_id_idx" ON "tasks" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "tasks_space_id_idx" ON "tasks" USING btree ("space_id");--> statement-breakpoint
CREATE INDEX "templates_owner_id_idx" ON "templates" USING btree ("owner_id");--> statement-breakpoint
CREATE POLICY "profiles_select_own" ON "profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("profiles"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "profiles_insert_own" ON "profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("profiles"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "profiles_update_own" ON "profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("profiles"."owner_id" = (select auth.uid())) WITH CHECK ("profiles"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "profiles_delete_own" ON "profiles" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("profiles"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "spaces_select_own" ON "spaces" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("spaces"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "spaces_insert_own" ON "spaces" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("spaces"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "spaces_update_own" ON "spaces" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("spaces"."owner_id" = (select auth.uid())) WITH CHECK ("spaces"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "spaces_delete_own" ON "spaces" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("spaces"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "tasks_select_own" ON "tasks" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("tasks"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "tasks_insert_own" ON "tasks" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("tasks"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "tasks_update_own" ON "tasks" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("tasks"."owner_id" = (select auth.uid())) WITH CHECK ("tasks"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "tasks_delete_own" ON "tasks" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("tasks"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "templates_select_own" ON "templates" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("templates"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "templates_insert_own" ON "templates" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("templates"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "templates_update_own" ON "templates" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("templates"."owner_id" = (select auth.uid())) WITH CHECK ("templates"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "templates_delete_own" ON "templates" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("templates"."owner_id" = (select auth.uid()));
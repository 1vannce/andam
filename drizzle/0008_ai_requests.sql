CREATE TABLE "ai_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_requests_owner_id_created_at_idx" ON "ai_requests" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE POLICY "ai_requests_select_own" ON "ai_requests" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("ai_requests"."owner_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "ai_requests_insert_own" ON "ai_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("ai_requests"."owner_id" = (select auth.uid()));
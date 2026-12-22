CREATE TABLE "open_places" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"let_in_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "open_places" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "open_places" ADD CONSTRAINT "open_places_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "open_places_waiting_idx" ON "open_places" USING btree ("created_at") WHERE "open_places"."let_in_at" is null;--> statement-breakpoint
-- As in 0001_grants.sql: start from nothing. The app's server reads and writes this table as the
-- database owner. Nobody else may, since a row with `let_in_at` lets people in.
REVOKE ALL ON TABLE "open_places" FROM "anon", "authenticated", "service_role";

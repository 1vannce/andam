ALTER TABLE "profiles" ADD COLUMN "details" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN "details" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_details_object" CHECK (jsonb_typeof("profiles"."details") = 'object');--> statement-breakpoint
ALTER TABLE "spaces" ADD CONSTRAINT "spaces_details_object" CHECK (jsonb_typeof("spaces"."details") = 'object');
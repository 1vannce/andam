ALTER TABLE "profiles" ADD COLUMN "language" text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "language_mix" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_language_allowed" CHECK ("profiles"."language" in ('en', 'ceb', 'tl'));--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_language_mix_allowed" CHECK ("profiles"."language_mix" in ('en', 'ceb', 'tl'));--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_language_mix_differs" CHECK ("profiles"."language_mix" is distinct from "profiles"."language");
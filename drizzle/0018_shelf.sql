ALTER TABLE "items" ADD COLUMN "review_topics" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "in_portfolio" boolean DEFAULT false NOT NULL;
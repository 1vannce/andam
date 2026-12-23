ALTER TABLE "ai_past_requests" ADD COLUMN "action" text;--> statement-breakpoint
ALTER TABLE "ai_requests" ADD COLUMN "action" text;--> statement-breakpoint
ALTER TABLE "ai_past_requests" ADD CONSTRAINT "ai_past_requests_action_allowed" CHECK ("ai_past_requests"."action" in ('draft', 'format', 'flashcards', 'quiz'));--> statement-breakpoint
ALTER TABLE "ai_requests" ADD CONSTRAINT "ai_requests_action_allowed" CHECK ("ai_requests"."action" in ('draft', 'format', 'flashcards', 'quiz'));
ALTER TABLE "items" DROP CONSTRAINT "items_file_has_path";--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "drive_id" text;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_space_id_drive_id_key" UNIQUE("space_id","drive_id");--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_file_has_one_place" CHECK (num_nonnulls("items"."file_path", "items"."drive_id") = (case when "items"."kind" = 'file' then 1 else 0 end));--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_drive_id_allowed" CHECK ("items"."drive_id" ~ '^[A-Za-z0-9_-]{1,200}$');
ALTER TABLE "eve"."threads" ADD COLUMN "data_source" text DEFAULT 'kite' NOT NULL;--> statement-breakpoint
ALTER TABLE "eve"."threads" ADD CONSTRAINT "threads_data_source_check" CHECK ("data_source" IN ('kite', 'nse'));

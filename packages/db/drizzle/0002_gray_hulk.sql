ALTER TABLE "credit_ledger" ADD COLUMN "reason" text DEFAULT 'video' NOT NULL;--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "edit" jsonb;--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "edit_error" text;
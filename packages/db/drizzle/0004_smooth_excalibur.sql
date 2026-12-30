ALTER TABLE "videos" ADD COLUMN "captions" text DEFAULT 'boxes' NOT NULL;--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "music" text DEFAULT 'none' NOT NULL;
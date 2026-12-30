ALTER TABLE "videos" ADD COLUMN "voice" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "videos" ADD COLUMN "language" text DEFAULT 'en' NOT NULL;
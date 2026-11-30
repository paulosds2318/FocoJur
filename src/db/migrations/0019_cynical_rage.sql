ALTER TABLE "user" ADD COLUMN "is_master" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "user" SET "is_master" = true WHERE "email" = 'admin@focojur.local';

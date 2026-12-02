ALTER TABLE "case" ADD COLUMN "lay_judge_id" uuid;--> statement-breakpoint
ALTER TABLE "movement" ADD COLUMN "flag" text;--> statement-breakpoint
ALTER TABLE "movement" ADD COLUMN "flag_note" text;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "hearing_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "inbox_item" ADD COLUMN "follow_up_every" text;--> statement-breakpoint
ALTER TABLE "inbox_item" ADD COLUMN "follow_up_next" date;--> statement-breakpoint
ALTER TABLE "case" ADD CONSTRAINT "case_lay_judge_id_lookup_id_fk" FOREIGN KEY ("lay_judge_id") REFERENCES "public"."lookup"("id") ON DELETE no action ON UPDATE no action;
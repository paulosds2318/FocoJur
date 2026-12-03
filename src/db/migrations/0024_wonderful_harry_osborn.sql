CREATE TABLE "case_labor_claim" (
	"case_id" uuid NOT NULL,
	"claim_id" uuid NOT NULL,
	CONSTRAINT "case_labor_claim_case_id_claim_id_pk" PRIMARY KEY("case_id","claim_id")
);
--> statement-breakpoint
ALTER TABLE "case_civil" ADD COLUMN "sent_to_firm_at" date;--> statement-breakpoint
ALTER TABLE "case_civil" ADD COLUMN "receiver_id" uuid;--> statement-breakpoint
ALTER TABLE "case_civil" ADD COLUMN "legal_notified_at" date;--> statement-breakpoint
ALTER TABLE "case_civil" ADD COLUMN "hearing_lawyer" text;--> statement-breakpoint
ALTER TABLE "case_labor" ADD COLUMN "internalize" boolean;--> statement-breakpoint
ALTER TABLE "case_labor" ADD COLUMN "leadership" text;--> statement-breakpoint
ALTER TABLE "case_labor" ADD COLUMN "hearing_lawyer_name" text;--> statement-breakpoint
ALTER TABLE "case_labor" ADD COLUMN "hearing_lawyer_phone" text;--> statement-breakpoint
ALTER TABLE "case_labor" ADD COLUMN "appeal_deposit" text;--> statement-breakpoint
ALTER TABLE "case_labor" ADD COLUMN "sent_to_firm_at" date;--> statement-breakpoint
ALTER TABLE "case_labor_claim" ADD CONSTRAINT "case_labor_claim_case_id_case_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."case"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "case_labor_claim" ADD CONSTRAINT "case_labor_claim_claim_id_lookup_id_fk" FOREIGN KEY ("claim_id") REFERENCES "public"."lookup"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "case_labor_claim_claim_idx" ON "case_labor_claim" USING btree ("claim_id");--> statement-breakpoint
ALTER TABLE "case_civil" ADD CONSTRAINT "case_civil_receiver_id_lookup_id_fk" FOREIGN KEY ("receiver_id") REFERENCES "public"."lookup"("id") ON DELETE no action ON UPDATE no action;
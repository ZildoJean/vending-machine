CREATE TABLE "guest_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" bigint NOT NULL,
	"last_seen_at" bigint NOT NULL,
	CONSTRAINT "guest_sessions_hash_len_ck" CHECK (char_length("guest_sessions"."token_hash") = 64)
);
--> statement-breakpoint
CREATE TABLE "guest_cash_insertions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "guest_cash_insertions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"guest_id" uuid NOT NULL,
	"amount_ar" integer NOT NULL,
	"insertion_id" text NOT NULL,
	"created_at" bigint NOT NULL,
	CONSTRAINT "guest_cash_insertions_amount_ck" CHECK ("guest_cash_insertions"."amount_ar" > 0 AND "guest_cash_insertions"."amount_ar" <= 100000 AND "guest_cash_insertions"."amount_ar" % 100 = 0)
);
--> statement-breakpoint
ALTER TABLE "guest_cash_insertions" ADD CONSTRAINT "guest_cash_insertions_guest_id_guest_sessions_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest_sessions"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "guest_sessions_token_hash_uq" ON "guest_sessions" USING btree ("token_hash");
--> statement-breakpoint
CREATE UNIQUE INDEX "guest_cash_insertions_insertion_uq" ON "guest_cash_insertions" USING btree ("insertion_id");
--> statement-breakpoint
CREATE INDEX "guest_cash_insertions_guest_idx" ON "guest_cash_insertions" USING btree ("guest_id","id");
--> statement-breakpoint
CREATE TRIGGER guest_cash_insertions_append_only BEFORE UPDATE OR DELETE ON "guest_cash_insertions"
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
--> statement-breakpoint
CREATE TRIGGER guest_cash_insertions_no_truncate BEFORE TRUNCATE ON "guest_cash_insertions"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
--> statement-breakpoint
ALTER TABLE "machine_state" ADD COLUMN "guest_id" uuid;
--> statement-breakpoint
ALTER TABLE "machine_state" ADD CONSTRAINT "machine_state_guest_id_guest_sessions_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest_sessions"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "machine_state" DROP CONSTRAINT "machine_state_shape_ck";
--> statement-breakpoint
ALTER TABLE "machine_state" ADD CONSTRAINT "machine_state_shape_ck" CHECK (("machine_state"."kind" = 'IDLE' AND "machine_state"."user_id" IS NULL AND "machine_state"."admin_id" IS NULL AND "machine_state"."guest_id" IS NULL AND "machine_state"."started_at" IS NULL AND "machine_state"."last_activity_at" IS NULL AND "machine_state"."phase" IS NULL)
        OR ("machine_state"."kind" = 'CLIENT_ACTIVE' AND "machine_state"."user_id" IS NOT NULL AND "machine_state"."admin_id" IS NULL AND "machine_state"."guest_id" IS NULL AND "machine_state"."started_at" IS NOT NULL AND "machine_state"."last_activity_at" IS NOT NULL AND "machine_state"."started_at" <= "machine_state"."last_activity_at" AND COALESCE("machine_state"."phase" IN ('SELECTING', 'DISPENSING'), false))
        OR ("machine_state"."kind" = 'GUEST_ACTIVE' AND "machine_state"."user_id" IS NULL AND "machine_state"."admin_id" IS NULL AND "machine_state"."guest_id" IS NOT NULL AND "machine_state"."started_at" IS NOT NULL AND "machine_state"."last_activity_at" IS NOT NULL AND "machine_state"."started_at" <= "machine_state"."last_activity_at" AND COALESCE("machine_state"."phase" IN ('SELECTING', 'DISPENSING'), false))
        OR ("machine_state"."kind" = 'MAINTENANCE' AND "machine_state"."admin_id" IS NOT NULL AND "machine_state"."user_id" IS NULL AND "machine_state"."guest_id" IS NULL AND "machine_state"."started_at" IS NOT NULL AND "machine_state"."last_activity_at" IS NOT NULL AND "machine_state"."started_at" <= "machine_state"."last_activity_at" AND "machine_state"."phase" IS NULL));
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "user_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "guest_id" uuid;
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_guest_id_guest_sessions_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest_sessions"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_payer_ck" CHECK (("orders"."user_id" IS NOT NULL) <> ("orders"."guest_id" IS NOT NULL));
--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT "orders_refund_coherence_ck";
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_refund_coherence_ck" CHECK (("orders"."guest_id" IS NOT NULL AND "orders"."refunded_ar" = 0 AND "orders"."status" IN ('PENDING_DISPENSE', 'DISPENSED', 'PARTIALLY_DISPENSED', 'FAILED'))
        OR ("orders"."guest_id" IS NULL AND (("orders"."status" = 'PENDING_DISPENSE' AND "orders"."refunded_ar" = 0)
          OR ("orders"."status" = 'DISPENSED' AND "orders"."refunded_ar" = 0)
          OR ("orders"."status" = 'PARTIALLY_DISPENSED' AND "orders"."refunded_ar" > 0 AND "orders"."refunded_ar" < "orders"."total_ar")
          OR ("orders"."status" = 'FAILED' AND "orders"."refunded_ar" = "orders"."total_ar"))));
--> statement-breakpoint
CREATE UNIQUE INDEX "orders_guest_idem_uq" ON "orders" USING btree ("guest_id","idempotency_key") WHERE "orders"."guest_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "orders_guest_created_idx" ON "orders" USING btree ("guest_id","created_at");

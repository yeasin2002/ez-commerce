import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261231194705 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "online_payment" drop constraint if exists "online_payment_tran_id_unique";`);
    this.addSql(`create table if not exists "online_payment" ("id" text not null, "tran_id" text not null, "cart_id" text not null, "payment_session_id" text not null, "amount" numeric not null, "status" text check ("status" in ('pending', 'paid', 'completed', 'needs_refund', 'refunded', 'expired')) not null default 'pending', "val_id" text null, "bank_tran_id" text null, "paid_amount" numeric null, "method" text null, "issue" text null, "tries" integer not null default 0, "order_id" text null, "refund_ref" text null, "raw_amount" jsonb not null, "raw_paid_amount" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "online_payment_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_online_payment_tran_id_unique" ON "online_payment" ("tran_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_online_payment_cart_id" ON "online_payment" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_online_payment_order_id" ON "online_payment" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_online_payment_deleted_at" ON "online_payment" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "online_payment" cascade;`);
  }

}

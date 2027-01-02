import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270102042317 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "loyalty_referral" drop constraint if exists "loyalty_referral_friend_id_unique";`);
    this.addSql(`alter table if exists "loyalty_member" drop constraint if exists "loyalty_member_referral_code_unique";`);
    this.addSql(`alter table if exists "loyalty_member" drop constraint if exists "loyalty_member_customer_id_unique";`);
    this.addSql(`alter table if exists "loyalty_entry" drop constraint if exists "loyalty_entry_key_unique";`);
    this.addSql(`create table if not exists "loyalty_entry" ("id" text not null, "customer_id" text not null, "type" text check ("type" in ('earned', 'redeemed', 'voucher_returned', 'referral', 'adjusted')) not null, "points" integer not null, "order_id" text null, "voucher_code" text null, "voucher_amount" integer null, "spend_per_point" integer null, "note" text null, "key" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "loyalty_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_entry_customer_id" ON "loyalty_entry" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_entry_order_id" ON "loyalty_entry" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_entry_voucher_code" ON "loyalty_entry" ("voucher_code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_loyalty_entry_key_unique" ON "loyalty_entry" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_entry_deleted_at" ON "loyalty_entry" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "loyalty_member" ("id" text not null, "customer_id" text not null, "referral_code" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "loyalty_member_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_loyalty_member_customer_id_unique" ON "loyalty_member" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_loyalty_member_referral_code_unique" ON "loyalty_member" ("referral_code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_member_deleted_at" ON "loyalty_member" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "loyalty_referral" ("id" text not null, "friend_id" text not null, "referrer_id" text not null, "order_id" text null, "points" integer null, "min_order" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "loyalty_referral_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_loyalty_referral_friend_id_unique" ON "loyalty_referral" ("friend_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_referral_referrer_id" ON "loyalty_referral" ("referrer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_loyalty_referral_deleted_at" ON "loyalty_referral" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "loyalty_entry" cascade;`);

    this.addSql(`drop table if exists "loyalty_member" cascade;`);

    this.addSql(`drop table if exists "loyalty_referral" cascade;`);
  }

}

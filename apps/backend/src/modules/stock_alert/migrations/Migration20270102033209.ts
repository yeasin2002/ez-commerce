import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270102033209 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "stock_alert" drop constraint if exists "stock_alert_email_variant_id_sales_channel_id_unique";`);
    this.addSql(`create table if not exists "stock_alert" ("id" text not null, "email" text not null, "variant_id" text not null, "sales_channel_id" text not null, "country_code" text null, "status" text check ("status" in ('pending', 'sending', 'sent', 'failed', 'skipped')) not null default 'pending', "attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stock_alert_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_alert_deleted_at" ON "stock_alert" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_stock_alert_email_variant_id_sales_channel_id_unique" ON "stock_alert" ("email", "variant_id", "sales_channel_id") WHERE status in ('pending', 'sending') and deleted_at is null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "stock_alert" cascade;`);
  }

}

import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270102034008 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cart_reminder_opt_out" drop constraint if exists "cart_reminder_opt_out_email_unique";`);
    this.addSql(`alter table if exists "cart_reminder" drop constraint if exists "cart_reminder_cart_id_unique";`);
    this.addSql(`create table if not exists "cart_reminder" ("id" text not null, "cart_id" text not null, "email" text not null, "status" text check ("status" in ('pending', 'sending', 'sent', 'failed', 'skipped')) not null default 'pending', "attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cart_reminder_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cart_reminder_cart_id_unique" ON "cart_reminder" ("cart_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cart_reminder_email" ON "cart_reminder" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cart_reminder_deleted_at" ON "cart_reminder" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "cart_reminder_opt_out" ("id" text not null, "email" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cart_reminder_opt_out_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cart_reminder_opt_out_email_unique" ON "cart_reminder_opt_out" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cart_reminder_opt_out_deleted_at" ON "cart_reminder_opt_out" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cart_reminder" cascade;`);

    this.addSql(`drop table if exists "cart_reminder_opt_out" cascade;`);
  }

}

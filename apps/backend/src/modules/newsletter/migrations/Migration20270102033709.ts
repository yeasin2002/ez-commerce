import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20270102033709 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "newsletter_delivery" drop constraint if exists "newsletter_delivery_newsletter_id_email_unique";`);
    this.addSql(`create table if not exists "newsletter" ("id" text not null, "subject" text not null, "body" text not null, "status" text check ("status" in ('draft', 'sending', 'sent')) not null default 'draft', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "newsletter_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_deleted_at" ON "newsletter" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "newsletter_delivery" ("id" text not null, "newsletter_id" text not null, "email" text not null, "status" text check ("status" in ('pending', 'sending', 'sent', 'failed', 'skipped')) not null default 'pending', "attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "newsletter_delivery_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_delivery_deleted_at" ON "newsletter_delivery" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_newsletter_delivery_newsletter_id_email_unique" ON "newsletter_delivery" ("newsletter_id", "email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_delivery_status" ON "newsletter_delivery" ("status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "newsletter" cascade;`);

    this.addSql(`drop table if exists "newsletter_delivery" cascade;`);
  }

}

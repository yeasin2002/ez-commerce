import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261231194706 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "steadfast_consignment" drop constraint if exists "steadfast_consignment_consignment_id_unique";`);
    this.addSql(`alter table if exists "steadfast_consignment" drop constraint if exists "steadfast_consignment_invoice_unique";`);
    this.addSql(`alter table if exists "steadfast_consignment" drop constraint if exists "steadfast_consignment_order_id_unique";`);
    this.addSql(`create table if not exists "steadfast_consignment" ("id" text not null, "order_id" text not null, "invoice" text not null, "cod_amount" numeric not null, "consignment_id" text null, "tracking_code" text null, "status" text null, "fulfillment_id" text null, "raw_cod_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "steadfast_consignment_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_steadfast_consignment_order_id_unique" ON "steadfast_consignment" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_steadfast_consignment_invoice_unique" ON "steadfast_consignment" ("invoice") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_steadfast_consignment_consignment_id_unique" ON "steadfast_consignment" ("consignment_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_steadfast_consignment_deleted_at" ON "steadfast_consignment" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "steadfast_consignment" cascade;`);
  }

}

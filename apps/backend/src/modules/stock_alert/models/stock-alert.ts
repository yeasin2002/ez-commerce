import { model } from "@medusajs/framework/utils";
import { EMAIL_STATUSES } from "../../../emails/statuses";

/** Someone who wants one email when a sold-out option is back. */
const StockAlert = model
  .define("stock_alert", {
    id: model.id({ prefix: "salert" }).primaryKey(),
    email: model.text(),
    variant_id: model.text(),
    /** Stock counts per sales channel */
    sales_channel_id: model.text(),
    /** The country of the page, for the link in the email */
    country_code: model.text().nullable(),
    status: model.enum([...EMAIL_STATUSES]).default("pending"),
    attempts: model.number().default(0),
  })
  .indexes([
    {
      on: ["email", "variant_id", "sales_channel_id"],
      unique: true,
      where: "status in ('pending', 'sending') and deleted_at is null",
    },
  ]);

export default StockAlert;

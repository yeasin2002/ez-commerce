import { model } from "@medusajs/framework/utils";
import { EMAIL_STATUSES } from "../../../emails/statuses";

/** One newsletter for one person. Created for every subscriber when staff press Send. */
const NewsletterDelivery = model
  .define("newsletter_delivery", {
    id: model.id({ prefix: "nldel" }).primaryKey(),
    newsletter_id: model.text(),
    email: model.text(),
    status: model.enum([...EMAIL_STATUSES]).default("pending"),
    attempts: model.number().default(0),
  })
  .indexes([{ on: ["newsletter_id", "email"], unique: true }, { on: ["status"] }]);

export default NewsletterDelivery;

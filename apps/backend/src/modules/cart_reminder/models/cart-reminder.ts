import { model } from "@medusajs/framework/utils";
import { EMAIL_STATUSES } from "../../../emails/statuses";

/** The one reminder of a cart */
const CartReminder = model.define("cart_reminder", {
  id: model.id({ prefix: "crem" }).primaryKey(),
  cart_id: model.text().unique(),
  email: model.text().index(),
  status: model.enum([...EMAIL_STATUSES]).default("pending"),
  attempts: model.number().default(0),
});

export default CartReminder;

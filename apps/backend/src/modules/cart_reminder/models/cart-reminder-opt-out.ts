import { model } from "@medusajs/framework/utils";

/** Someone who doesn't want reminders about a cart any more */
const CartReminderOptOut = model.define("cart_reminder_opt_out", {
  id: model.id({ prefix: "cremout" }).primaryKey(),
  email: model.text().unique(),
});

export default CartReminderOptOut;

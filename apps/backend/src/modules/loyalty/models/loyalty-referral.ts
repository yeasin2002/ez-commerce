import { model } from "@medusajs/framework/utils";

/** Who invited a customer. Each customer can be invited once. */
const LoyaltyReferral = model.define("loyalty_referral", {
  id: model.id({ prefix: "loyref" }).primaryKey(),
  friend_id: model.text().unique(),
  referrer_id: model.text().index(),
  /** The friend's order that both get points for, with the settings of that moment */
  order_id: model.text().nullable(),
  points: model.number().nullable(),
  min_order: model.number().nullable(),
});

export default LoyaltyReferral;

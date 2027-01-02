import { model } from "@medusajs/framework/utils";

/** The invite code of a customer */
const LoyaltyMember = model.define("loyalty_member", {
  id: model.id({ prefix: "loymem" }).primaryKey(),
  customer_id: model.text().unique(),
  referral_code: model.text().unique(),
});

export default LoyaltyMember;

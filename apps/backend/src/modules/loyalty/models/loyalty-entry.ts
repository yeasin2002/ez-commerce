import { model } from "@medusajs/framework/utils";

/** A change of someone's points. Entries are only added, and the balance is their sum. */
const LoyaltyEntry = model.define("loyalty_entry", {
  id: model.id({ prefix: "loyen" }).primaryKey(),
  customer_id: model.text().index(),
  type: model.enum(["earned", "redeemed", "voucher_returned", "referral", "adjusted"]),
  points: model.number(),
  order_id: model.text().index().nullable(),
  /** The promo code that the points were swapped for */
  voucher_code: model.text().index().nullable(),
  voucher_amount: model.number().nullable(),
  /** The money for one point when the order first earned. Later changes of the setting don't count. */
  spend_per_point: model.number().nullable(),
  note: model.text().nullable(),
  /** Names what the entry is for, so the same event can't add it twice */
  key: model.text().unique(),
});

export default LoyaltyEntry;

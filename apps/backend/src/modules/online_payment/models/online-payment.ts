import { model } from "@medusajs/framework/utils";

/**
 * One attempt to pay a cart on the gateway's page. Medusa deletes a cart's payment session when the
 * cart changes, so this is the record that survives until the money has an order or is refunded.
 */
const OnlinePayment = model.define("online_payment", {
  id: model.id({ prefix: "opay" }).primaryKey(),
  tran_id: model.text().unique(),
  cart_id: model.text().index(),
  payment_session_id: model.text(),
  amount: model.bigNumber(),
  /**
   * pending: not paid as far as we know. paid: the money arrived, the order is still to be created.
   * completed: has an order. needs_refund: staff have to send the money back.
   * expired: never paid, and too old to ask about again.
   */
  status: model
    .enum(["pending", "paid", "completed", "needs_refund", "refunded", "expired"])
    .default("pending"),
  val_id: model.text().nullable(),
  bank_tran_id: model.text().nullable(),
  paid_amount: model.bigNumber().nullable(),
  method: model.text().nullable(),
  /** Why the money has to go back, in words for staff */
  issue: model.text().nullable(),
  /** Failed tries to create the order */
  tries: model.number().default(0),
  order_id: model.text().index().nullable(),
  refund_ref: model.text().nullable(),
});

export default OnlinePayment;

import { model } from "@medusajs/framework/utils";

/** The parcel of an order at Steadfast. An order has at most one, so it can't be sent twice. */
const Consignment = model.define("steadfast_consignment", {
  id: model.id({ prefix: "stdf" }).primaryKey(),
  order_id: model.text().unique(),
  /** Our reference at Steadfast, which refuses to use the same one twice */
  invoice: model.text().unique(),
  cod_amount: model.bigNumber(),
  /** Empty until Steadfast confirmed the parcel */
  consignment_id: model.text().unique().nullable(),
  tracking_code: model.text().nullable(),
  /** The courier's own status, for example in_review or delivered */
  status: model.text().nullable(),
  /** Set once the order is marked as shipped */
  fulfillment_id: model.text().nullable(),
});

export default Consignment;

import { HttpTypes } from "@medusajs/types";

export const ONLINE_PAYMENT = "pp_sslcommerz_sslcommerz";

// Payment providers customers can use, with the name shown to them.
export const PAYMENT_LABELS: Record<string, string> = {
  pp_system_default: "Cash on Delivery",
  [ONLINE_PAYMENT]: "Online payment",
};

export const isOnlinePayment = (providerId?: string) =>
  providerId === ONLINE_PAYMENT;

/** SSLCommerz takes BDT 10 to 500,000 for one payment. */
export const canPayOnline = ({
  currency_code,
  total,
}: Pick<HttpTypes.StoreCart, "currency_code" | "total">) =>
  currency_code === "bdt" && total >= 10 && total <= 500_000;

/** Orders without a payment, for example free ones, count as Cash on Delivery. */
export const getOrderProvider = (
  order: Pick<HttpTypes.StoreOrder, "payment_collections">,
) =>
  order.payment_collections
    ?.flatMap(({ payments }) => payments ?? [])
    .find(({ provider_id }) => provider_id in PAYMENT_LABELS)?.provider_id ??
  "pp_system_default";

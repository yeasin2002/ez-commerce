import { HttpTypes } from "@medusajs/types";
import { hasCompleteAddress } from "./schema";

// Payment providers customers can use, with the name shown to them.
export const PAYMENT_LABELS: Record<string, string> = {
  pp_system_default: "Cash on Delivery",
};

export const getSelectedDelivery = (
  cart: HttpTypes.StoreCart,
  options: HttpTypes.StoreCartShippingOption[] | null,
) =>
  options?.find((option) =>
    cart.shipping_methods?.some(
      (method) => method.shipping_option_id === option.id,
    ),
  );

export const getSelectedProvider = (cart: HttpTypes.StoreCart) =>
  cart.payment_collection?.payment_sessions?.find(
    (session) =>
      session.provider_id in PAYMENT_LABELS &&
      ["pending", "authorized"].includes(session.status),
  )?.provider_id;

// The first step the cart still needs: 1 address, 2 delivery, 3 payment, 4 review.
export const getCheckoutStep = (
  cart: HttpTypes.StoreCart,
  options: HttpTypes.StoreCartShippingOption[] | null,
) => {
  if (!hasCompleteAddress(cart)) return 1;
  if (!getSelectedDelivery(cart, options)) return 2;
  if (!getSelectedProvider(cart)) return 3;
  return 4;
};

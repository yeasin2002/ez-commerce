import type { Metadata } from "next";
import { Checkout } from "@/feature/checkout/Checkout";
import { CheckoutMessage } from "@/feature/checkout/CheckoutMessage";
import { PlaceOrderButton } from "@/feature/checkout/PlaceOrderButton";
import { hasCompleteAddress } from "@/feature/checkout/schema";
import { retrieveCart } from "@lib/data/cart";
import { retrieveCustomer } from "@lib/data/customer";
import { listCartShippingMethods } from "@lib/data/fulfillment";
import { listCartPaymentMethods } from "@lib/data/payment";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Enter your address, choose a delivery method and place your order.",
  robots: { index: false },
};

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;
  const cart = await retrieveCart();

  // The order exists but the customer never saw the confirmation, for example
  // because the connection dropped. Completing again returns the same order.
  if (cart?.completed_at) {
    return (
      <CheckoutMessage
        title="Order already placed"
        text="The order for this cart has already been placed."
        countryCode={countryCode}
      >
        <PlaceOrderButton countryCode={countryCode} label="View your order" />
      </CheckoutMessage>
    );
  }

  if (!cart?.items?.length) {
    return (
      <CheckoutMessage
        title="Your cart is empty"
        text="Add something to your cart before checking out."
        countryCode={countryCode}
      />
    );
  }

  const [customer, options, providers] = await Promise.all([
    retrieveCustomer(),
    hasCompleteAddress(cart) ? listCartShippingMethods(cart.id) : [],
    cart.region_id ? listCartPaymentMethods(cart.region_id) : null,
  ]);

  return (
    <Checkout
      cart={cart}
      customer={customer}
      isSessionExpired={!customer && !!cart.customer?.has_account}
      options={options}
      providers={providers}
      countryCode={countryCode}
    />
  );
}

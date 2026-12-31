import { convertToLocale } from "@lib/util/money";
import { isOnlinePayment, PAYMENT_LABELS } from "@lib/util/payment";
import { HttpTypes } from "@medusajs/types";
import React from "react";
import { AddressLines } from "./AddressLines";
import { LineItems } from "./LineItems";
import { PlaceOrderButton } from "./PlaceOrderButton";

export const DetailBlock = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5 text-xs text-ink/80 font-sans">
    <h3 className="text-[11px] font-bold uppercase tracking-wider text-mute">
      {title}
    </h3>
    {children}
  </div>
);

interface ReviewStepProps {
  cart: HttpTypes.StoreCart;
  delivery: HttpTypes.StoreCartShippingOption;
  providerId: string;
  countryCode: string;
}

export function ReviewStep({
  cart,
  delivery,
  providerId,
  countryCode,
}: ReviewStepProps) {
  const total = convertToLocale({
    amount: cart.total,
    currency_code: cart.currency_code,
  });
  const isOnline = isOnlinePayment(providerId);

  return (
    <div className="space-y-6">
      <LineItems items={cart.items ?? []} currencyCode={cart.currency_code} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-hairline-soft pt-4">
        <DetailBlock title="Deliver to">
          <AddressLines address={cart.shipping_address} />
          <p>{cart.email}</p>
        </DetailBlock>
        <DetailBlock title="Billing address">
          <AddressLines address={cart.billing_address} />
        </DetailBlock>
        <DetailBlock title="Delivery method">
          <p className="font-bold text-ink">{delivery.name}</p>
          <p>{delivery.type?.description}</p>
        </DetailBlock>
        <DetailBlock title="Payment method">
          <p className="font-bold text-ink">{PAYMENT_LABELS[providerId]}</p>
          <p>
            {isOnline ? "Amount to pay now" : "Amount due on delivery"}: {total}
          </p>
        </DetailBlock>
      </div>

      <PlaceOrderButton
        countryCode={countryCode}
        isOnline={isOnline}
        label={isOnline ? `Pay online · ${total}` : `Place order · ${total}`}
      />
    </div>
  );
}

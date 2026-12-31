import type { Metadata } from "next";
import { getPaymentStatus } from "@/feature/account/order-status";
import { AddressLines, MASKED } from "@/feature/checkout/AddressLines";
import { LineItems } from "@/feature/checkout/LineItems";
import { DetailBlock } from "@/feature/checkout/ReviewStep";
import { stepButtonClass } from "@/feature/checkout/StepCard";
import { Totals } from "@/feature/checkout/Totals";
import { retrieveOrder } from "@lib/data/orders";
import { convertToLocale } from "@lib/util/money";
import {
  getOrderProvider,
  isOnlinePayment,
  PAYMENT_LABELS,
} from "@lib/util/payment";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Your Order",
  description: "The items, total and delivery details of your order.",
  robots: { index: false },
};

export default async function OrderConfirmedPage({
  params,
}: {
  params: Promise<{ countryCode: string; id: string }>;
}) {
  const { countryCode, id } = await params;
  const order = await retrieveOrder(id);

  if (!order) {
    notFound();
  }

  const providerId = getOrderProvider(order);
  const isCanceled = order.status === "canceled";

  return (
    <div className="container-page py-10 lg:py-16 max-w-3xl space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-4xl sm:text-5xl font-display font-normal uppercase tracking-wider text-ink">
          {isCanceled ? "Order cancelled" : "Thank you for your order"}
        </h1>
        <p className="text-sm text-ink font-sans">
          Order number: <strong>#{order.display_id}</strong>
        </p>
        <p className="text-xs text-mute font-sans">
          Please keep this number. You will need it if you contact us.
        </p>
      </div>

      <div className="border border-hairline-soft rounded-xl p-6">
        <LineItems
          items={order.items ?? []}
          currencyCode={order.currency_code}
        />
        <Totals totals={order} hasDelivery />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border border-hairline-soft rounded-xl p-6">
        <DetailBlock title="Deliver to">
          <AddressLines address={order.shipping_address} />
          {order.shipping_address?.address_1 === MASKED && (
            <p className="text-mute">
              Street and phone number are hidden here for your privacy.
            </p>
          )}
        </DetailBlock>
        <DetailBlock title="Billing address">
          <AddressLines address={order.billing_address} />
        </DetailBlock>
        <DetailBlock title="Delivery method">
          <p className="font-bold text-ink">
            {order.shipping_methods?.map(({ name }) => name).join(", ")}
          </p>
        </DetailBlock>
        <DetailBlock title="Payment method">
          <p className="font-bold text-ink">
            {PAYMENT_LABELS[providerId]}
          </p>
          {!isCanceled && isOnlinePayment(providerId) && (
            <p>
              {order.payment_status === "authorized"
                ? "We received your payment and are checking it. We prepare your order after that."
                : getPaymentStatus(order).label}
            </p>
          )}
          {!isCanceled && !isOnlinePayment(providerId) && (
            <p>
              Amount due on delivery:{" "}
              {convertToLocale({
                amount: order.total,
                currency_code: order.currency_code,
              })}
            </p>
          )}
        </DetailBlock>
      </div>

      <div className="text-center">
        <Link
          href={`/${countryCode}/shop`}
          className={`${stepButtonClass} inline-flex items-center`}
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}

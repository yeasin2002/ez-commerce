import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import {
  AddressLines,
  BuyAgain,
  DeliveryMethod,
  formatOrderDate,
  getOrderStatus,
  getPaymentStatus,
  OrderActions,
  OrderItems,
  OrderSummary,
  OrderTimeline,
  StatusBadge,
} from "@/feature/account";
import {
  getOrderSelfService,
  listReturnReasons,
  retrieveOwnOrder,
} from "@/lib/data/orders";
import { getOrderProvider, PAYMENT_LABELS } from "@lib/util/payment";
import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Order Details",
};

interface PageProps {
  params: Promise<{
    countryCode: string;
    id: string;
  }>;
}

export default async function OrderDetailsPage({ params }: PageProps) {
  const { countryCode, id } = await params;

  const [order, selfService, reasons] = await Promise.all([
    retrieveOwnOrder(id),
    getOrderSelfService(id),
    listReturnReasons(),
  ]);

  if (!order) {
    notFound();
  }

  const payment = getPaymentStatus(order);

  return (
    <div className="space-y-6">
      {/* Back to list navigation */}
      <div>
        <Link
          href={`/${countryCode}/account/orders`}
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mute hover:text-ink dark:hover:text-canvas transition-colors font-sans"
        >
          <IconArrowLeft size={14} />
          <span>Back to orders</span>
        </Link>
      </div>

      {/* Header Info */}
      <div className="pb-5 border-b border-hairline-soft flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl font-display uppercase tracking-wider text-ink dark:text-canvas">
              Order #{order.display_id}
            </h1>
            <StatusBadge {...getOrderStatus(order)} />
          </div>
          <p className="text-xs text-mute mt-1 font-sans">
            Placed on {formatOrderDate(order.created_at, true)}
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="h-10 self-start rounded-full px-5 text-xs font-semibold"
        >
          <Link href={`/${countryCode}/account/orders/details/${id}/invoice`}>
            Invoice
          </Link>
        </Button>
      </div>

      {/* Detailed Columns Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Timeline, Items list, Addresses, Payment */}
        <div className="lg:col-span-8 space-y-6">
          <OrderTimeline order={order} />
          <OrderActions
            order={order}
            selfService={selfService}
            reasons={reasons}
          />
          <OrderItems order={order} />
          <BuyAgain orderId={order.id} countryCode={countryCode} />

          {/* Shipping & Payment Grid row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-2">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-mute font-sans">
                Shipping Address
              </h4>
              {order.shipping_address && (
                <AddressLines address={order.shipping_address} />
              )}
            </div>

            <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-2">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-mute font-sans">
                Billing Address
              </h4>
              {order.billing_address && (
                <AddressLines address={order.billing_address} />
              )}
            </div>

            <DeliveryMethod order={order} />

            <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-2">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-mute font-sans">
                Payment Method
              </h4>
              <div className="text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed space-y-1.5">
                <p className="font-bold text-ink dark:text-canvas">
                  {PAYMENT_LABELS[getOrderProvider(order)]}
                </p>
                <StatusBadge {...payment} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary Pricing breakdown */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <OrderSummary order={order} />
        </div>
      </div>
    </div>
  );
}

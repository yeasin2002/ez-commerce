import type { Metadata } from "next";
import {
  AddressLines,
  formatOrderDate,
  getOrderStatus,
  getPaymentStatus,
  StatusBadge,
} from "@/feature/account";
import { listOrders } from "@/lib/data/orders";
import { convertToLocale } from "@/lib/util/money";
import { cn } from "@/lib/utils";
import { HttpTypes } from "@medusajs/types";
import {
  IconArrowLeft,
  IconCheck,
  IconClock,
  IconShoppingBag,
} from "@tabler/icons-react";
import Image from "next/image";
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

type OrderDetails = Omit<HttpTypes.StoreOrder, "fulfillments"> & {
  discount_subtotal: number;
  canceled_at?: string | null;
  fulfillments?: (HttpTypes.StoreOrderFulfillment & {
    labels?: {
      id: string;
      tracking_number?: string | null;
      tracking_url?: string | null;
    }[];
  })[];
};

const ORDER_FIELDS = [
  "+item_subtotal",
  "+shipping_subtotal",
  "+discount_subtotal",
  "+tax_total",
  "+canceled_at",
  "*items",
  "*shipping_address",
  "*billing_address",
  "*shipping_methods",
  "*fulfillments",
  "*fulfillments.labels",
].join(",");

type TimelineStep = {
  status: string;
  description: string;
  done: boolean;
  date?: string | Date | null;
};

function getTimeline(order: OrderDetails): TimelineStep[] {
  const placed = {
    status: "Order Placed",
    description: "Your order has been placed.",
    done: true,
    date: order.created_at,
  };

  if (order.status === "canceled") {
    return [
      placed,
      {
        status: "Cancelled",
        description: "This order was cancelled.",
        done: true,
        date: order.canceled_at,
      },
    ];
  }

  const fulfillments = (order.fulfillments ?? []).filter((f) => !f.canceled_at);
  const lastDate = (key: "packed_at" | "shipped_at" | "delivered_at") =>
    fulfillments
      .map((f) => f[key])
      .filter((date) => date !== null)
      .sort()
      .at(-1);

  const status = order.fulfillment_status;
  const delivered = status === "delivered";
  const shipped =
    delivered || status === "shipped" || status === "partially_delivered";
  const packed =
    shipped || status === "fulfilled" || status === "partially_shipped";

  return [
    placed,
    {
      status: "Packed",
      description: "Your items are packed and ready to be handed over.",
      done: packed,
      date: lastDate("packed_at"),
    },
    {
      status: "Shipped",
      description: "The courier has your package.",
      done: shipped,
      date: lastDate("shipped_at"),
    },
    {
      status: "Delivered",
      description: "Your package has been delivered.",
      done: delivered,
      date: lastDate("delivered_at"),
    },
  ];
}

export default async function OrderDetailsPage({ params }: PageProps) {
  const { countryCode, id } = await params;

  // GET /store/orders/:id returns any customer's order. The list endpoint only
  // returns orders of the signed-in customer, so it is used for the lookup.
  const [order] = (await listOrders(1, 0, {
    id,
    fields: ORDER_FIELDS,
  })) as OrderDetails[];

  if (!order) {
    notFound();
  }

  const timeline = getTimeline(order);
  const payment = getPaymentStatus(order);
  const labels = (order.fulfillments ?? [])
    .filter((fulfillment) => !fulfillment.canceled_at)
    .flatMap((fulfillment) => fulfillment.labels ?? [])
    .filter((label) => label.tracking_number);

  const formatCurrency = (amount: number) =>
    convertToLocale({ amount, currency_code: order.currency_code });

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
      </div>

      {/* Detailed Columns Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Timeline, Items list, Addresses, Payment */}
        <div className="lg:col-span-8 space-y-6">
          {/* Timeline Tracking */}
          <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-ink dark:text-canvas border-b border-hairline-soft/80 pb-3 mb-6 font-sans">
              Order Progress Timeline
            </h3>

            {/* Vertical timeline steps */}
            <div className="relative border-l border-hairline pl-6 ml-3 space-y-8">
              {timeline.map((step, idx) => {
                const isCurrent =
                  step.done &&
                  (idx === timeline.length - 1 || !timeline[idx + 1].done);
                return (
                  <div key={idx} className="relative">
                    {/* Circle Bullet icon */}
                    <div
                      className={cn(
                        "absolute -left-8.75 top-0 w-6 h-6 rounded-full flex items-center justify-center border text-[9px] font-bold z-10 transition-colors duration-300",
                        step.done
                          ? isCurrent
                            ? "bg-ink text-canvas border-ink"
                            : "bg-emerald-600 border-emerald-600 text-canvas"
                          : "bg-canvas dark:bg-zinc-950 border-hairline text-mute",
                      )}
                    >
                      {step.done ? (
                        <IconCheck size={10} className="stroke-3" />
                      ) : (
                        <IconClock size={10} />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                        <h4
                          className={cn(
                            "text-xs font-bold font-sans",
                            step.done
                              ? "text-ink dark:text-canvas"
                              : "text-mute",
                          )}
                        >
                          {step.status}
                        </h4>
                        <span className="text-[10px] text-mute font-sans">
                          {step.done
                            ? step.date && formatOrderDate(step.date, true)
                            : "Pending"}
                        </span>
                      </div>
                      <p className="text-[11px] text-mute font-sans leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Purchased Items List */}
          <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-ink dark:text-canvas border-b border-hairline-soft/80 pb-3 mb-4 font-sans">
              Items Ordered
            </h3>

            <div className="divide-y divide-hairline-soft/60">
              {(order.items ?? []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 py-4 first:pt-1 last:pb-1"
                >
                  <div className="w-14 h-14 bg-cloud/50 dark:bg-zinc-900 border border-hairline-soft rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                    {item.thumbnail ? (
                      <Image
                        src={item.thumbnail}
                        alt=""
                        width={56}
                        height={56}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <IconShoppingBag size={22} className="text-mute" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-ink dark:text-canvas truncate font-sans">
                      {item.product_title ?? item.title}
                    </h4>
                    {item.variant_title && (
                      <p className="text-[10px] text-mute mt-1 font-sans">
                        {item.variant_title}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-mute block font-sans">
                      {item.quantity} × {formatCurrency(item.unit_price)}
                    </span>
                    <span className="text-xs font-bold text-ink dark:text-canvas font-sans mt-1 block">
                      {formatCurrency(item.unit_price * item.quantity)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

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

            <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-2">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-mute font-sans">
                Delivery Method
              </h4>
              <div className="text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed">
                {order.shipping_methods?.map((method) => (
                  <p
                    key={method.id}
                    className="font-bold text-ink dark:text-canvas"
                  >
                    {method.name}
                  </p>
                ))}
                {labels.length > 0 ? (
                  labels.map((label) => (
                    <p key={label.id} className="mt-1 break-all">
                      Tracking number:{" "}
                      {label.tracking_url?.startsWith("http") ? (
                        <a
                          href={label.tracking_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold underline underline-offset-2"
                        >
                          {label.tracking_number}
                        </a>
                      ) : (
                        <span className="font-bold">
                          {label.tracking_number}
                        </span>
                      )}
                    </p>
                  ))
                ) : (
                  <p className="text-mute mt-1">
                    Tracking number: not available yet.
                  </p>
                )}
              </div>
            </div>

            <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-2">
              <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-mute font-sans">
                Payment Method
              </h4>
              <div className="text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed space-y-1.5">
                <p className="font-bold text-ink dark:text-canvas">
                  Cash on Delivery
                </p>
                <StatusBadge {...payment} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary Pricing breakdown */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6">
            <h3 className="text-base font-display uppercase tracking-wider text-ink dark:text-canvas border-b border-hairline-soft pb-3.5 mb-4">
              Order Summary
            </h3>

            <div className="space-y-3.5 pb-4 border-b border-hairline-soft text-xs text-ink/80 dark:text-canvas/80 font-sans">
              <div className="flex items-center justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-ink dark:text-canvas">
                  {formatCurrency(order.item_subtotal)}
                </span>
              </div>
              {order.discount_subtotal > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sale">Discount</span>
                  <span className="font-bold text-sale">
                    -{formatCurrency(order.discount_subtotal)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span>Delivery</span>
                <span className="font-semibold text-ink dark:text-canvas">
                  {formatCurrency(order.shipping_subtotal)}
                </span>
              </div>
              {order.tax_total > 0 && (
                <div className="flex items-center justify-between">
                  <span>Tax</span>
                  <span className="font-semibold text-ink dark:text-canvas">
                    {formatCurrency(order.tax_total)}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-4 flex items-baseline justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-ink dark:text-canvas font-sans">
                  Total
                </span>
                <span className="block text-[9px] text-mute font-sans mt-0.5 leading-none">
                  {payment.label}
                </span>
              </div>
              <span className="text-2xl font-bold tracking-tight text-ink dark:text-canvas font-sans">
                {formatCurrency(order.total)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

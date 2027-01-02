import { PersonalisationLine } from "@/components/shared/personalisation-line";
import type { PublicOrder } from "@/lib/data/orders";
import { convertToLocale } from "@/lib/util/money";
import { IconShoppingBag } from "@tabler/icons-react";
import Image from "next/image";
import { getPaymentStatus } from "./order-status";

// Shared by the account order page and the page for guests who track an order.
type SectionProps = { order: PublicOrder };

const getFormatter = (order: PublicOrder) => (amount: number) =>
  convertToLocale({ amount, currency_code: order.currency_code });

export function OrderItems({ order }: SectionProps) {
  const formatCurrency = getFormatter(order);

  return (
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
              <PersonalisationLine
                item={item}
                currencyCode={order.currency_code}
              />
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
  );
}

export function DeliveryMethod({ order }: SectionProps) {
  const labels = (order.fulfillments ?? [])
    .filter((fulfillment) => !fulfillment.canceled_at)
    .flatMap((fulfillment) => fulfillment.labels ?? [])
    .filter((label) => label.tracking_number);

  return (
    <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-2">
      <h4 className="text-[10px] font-extrabold uppercase tracking-widest text-mute font-sans">
        Delivery Method
      </h4>
      <div className="text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed">
        {order.shipping_methods?.map((method) => (
          <p key={method.id} className="font-bold text-ink dark:text-canvas">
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
                <span className="font-bold">{label.tracking_number}</span>
              )}
            </p>
          ))
        ) : (
          <p className="text-mute mt-1">Tracking number: not available yet.</p>
        )}
      </div>
    </div>
  );
}

export function OrderSummary({ order }: SectionProps) {
  const formatCurrency = getFormatter(order);

  return (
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
            {getPaymentStatus(order).label}
          </span>
        </div>
        <span className="text-2xl font-bold tracking-tight text-ink dark:text-canvas font-sans">
          {formatCurrency(order.total)}
        </span>
      </div>
    </div>
  );
}

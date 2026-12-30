import { convertToLocale } from "@lib/util/money";

interface TotalsProps {
  // `subtotal` in Medusa already includes shipping, so the parts are used here.
  // `discount_subtotal` is returned by the API but missing from the SDK types.
  totals: {
    currency_code: string;
    item_subtotal: number;
    shipping_subtotal: number;
    discount_subtotal?: number;
    tax_total: number;
    total: number;
  };
  hasDelivery: boolean;
}

export function Totals({ totals, hasDelivery }: TotalsProps) {
  const discount = totals.discount_subtotal ?? 0;
  const format = (amount: number) =>
    convertToLocale({ amount, currency_code: totals.currency_code });

  return (
    <>
      <div className="border-t border-hairline-soft pt-4 pb-4 space-y-2.5 text-xs text-ink/80 font-sans">
        <div className="flex items-center justify-between">
          <span>Subtotal</span>
          <span className="font-semibold text-ink">
            {format(totals.item_subtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Delivery</span>
          <span className="font-semibold text-ink">
            {hasDelivery
              ? format(totals.shipping_subtotal)
              : "Choose a delivery method"}
          </span>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between text-[#0f766e] dark:text-emerald-400">
            <span>Discount</span>
            <span className="font-bold">
              -{format(discount)}
            </span>
          </div>
        )}
        {totals.tax_total > 0 && (
          <div className="flex items-center justify-between">
            <span>Tax</span>
            <span className="font-semibold text-ink">
              {format(totals.tax_total)}
            </span>
          </div>
        )}
      </div>

      <div className="border-t border-hairline-soft pt-4 flex items-baseline justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-ink font-sans">
          Total
        </span>
        <span className="text-2xl font-bold tracking-tight text-ink font-sans">
          {format(totals.total)}
        </span>
      </div>
    </>
  );
}

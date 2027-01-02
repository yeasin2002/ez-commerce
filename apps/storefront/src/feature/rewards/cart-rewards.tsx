"use client";

import { Button } from "@/components/ui/button";
import { useCart, useCartVoucher } from "@lib/hooks/api/use-cart";
import { useLoyalty } from "@lib/hooks/api/use-loyalty";
import { convertToLocale } from "@lib/util/money";
import { Gift } from "lucide-react";
import { formatPoints } from "./referral-rule";

interface CartRewardsProps {
  /** The cart is changing, so its value isn't certain. */
  isCartBusy: boolean;
}

/** Lets a signed-in customer pay with points or a voucher. */
export function CartRewards({ isCartBusy }: CartRewardsProps) {
  const { data: loyalty } = useLoyalty();
  const { data: cart, isFetching } = useCart();
  const voucherUse = useCartVoucher();

  if (!loyalty || !cart) return null;

  const { program, balance } = loyalty;
  const currency_code = cart.currency_code;
  const isOn =
    program.is_enabled &&
    program.currency_code.toLowerCase() === currency_code.toLowerCase();

  const isInCart = (code: string) =>
    cart.promotions?.some((promotion) => promotion.code === code);
  const vouchers = loyalty.vouchers.filter(
    (voucher) =>
      voucher.currency_code.toLowerCase() === currency_code.toLowerCase(),
  );
  const unused = vouchers.filter(({ code }) => !isInCart(code));
  const applied = vouchers.filter(({ code }) => isInCart(code));

  if (!isOn && vouchers.length === 0) return null;

  const money = (amount: number) => convertToLocale({ amount, currency_code });

  // What the products cost after every discount so far
  const productsTotal = Math.max(0, cart.item_total - cart.item_tax_total);
  // Some products never get a discount, so a voucher can't pay for them
  const discountable = (cart.items ?? []).reduce(
    (sum, item) =>
      item.is_discountable === false ? sum - (item.total ?? 0) : sum,
    productsTotal,
  );
  // A voucher works once, so more points than this would be lost
  const pointsThatFit = Math.floor(discountable / program.point_value);
  const points = Math.min(Math.floor(balance), pointsThatFit);
  const canSwap = isOn && points > 0 && points >= program.min_redeem_points;
  const earned = isOn ? Math.floor(productsTotal / program.spend_per_point) : 0;

  const isBusy = isCartBusy || isFetching || voucherUse.isPending;

  let swapHint: string | null = null;
  if (isOn && !canSwap && balance > 0 && productsTotal > 0) {
    swapHint =
      balance < program.min_redeem_points
        ? `You have ${formatPoints(balance)}. You can use them from ${formatPoints(program.min_redeem_points)}.`
        : "You can't use points on this cart, because too little is left to take off.";
  }

  return (
    <section
      aria-labelledby="cart-rewards"
      className="space-y-4 rounded-xl border border-hairline-soft bg-canvas p-4 font-sans"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cloud/50 text-ink/70">
          <Gift aria-hidden="true" className="size-4.5" />
        </div>
        <div>
          <h2 id="cart-rewards" className="text-xs font-bold text-ink">
            Rewards
          </h2>
          {earned > 0 && (
            <p className="mt-0.5 text-xs text-mute">
              You get about {formatPoints(earned)} when this order is delivered.
            </p>
          )}
        </div>
      </div>

      {applied.map(({ code, amount }) => (
        <p key={code} className="text-xs text-ink">
          Voucher <strong className="break-all">{code}</strong> for{" "}
          {money(amount)} is in this cart.
        </p>
      ))}

      {unused.map(({ code, amount }) => (
        <div
          key={code}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0 text-xs text-ink">
            <p>
              Voucher <strong className="break-all">{code}</strong> for{" "}
              {money(amount)}
            </p>
            {amount > discountable && (
              <p className="mt-0.5 text-mute">
                Worth more than it can take off this cart. It works once, so the
                rest is lost.
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            aria-label={`Use voucher ${code}`}
            disabled={isBusy || discountable <= 0}
            onClick={() => voucherUse.mutate({ code })}
            className="h-10 rounded-full px-5 text-xs font-semibold"
          >
            Use voucher
          </Button>
        </div>
      ))}

      {canSwap && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink">
            You have {formatPoints(balance)}. Use {formatPoints(points)} for{" "}
            {money(points * program.point_value)} off.
          </p>
          <Button
            type="button"
            disabled={isBusy}
            onClick={() => voucherUse.mutate({ points })}
            className="h-10 rounded-full bg-ink px-5 text-xs font-semibold text-canvas hover:bg-charcoal"
          >
            {voucherUse.isPending ? "Please wait..." : "Use points"}
          </Button>
        </div>
      )}
      {swapHint && <p className="text-xs text-mute">{swapHint}</p>}

      {voucherUse.isError && (
        <p role="alert" className="text-xs font-medium text-sale">
          {voucherUse.error.message}
        </p>
      )}
      {voucherUse.isSuccess && (
        <p role="status" className="text-xs font-medium text-emerald-700">
          Your voucher is in the cart.
        </p>
      )}
    </section>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import { useApplyPromotion, useRemovePromotion } from "@lib/hooks/api/use-cart";
import { HttpTypes } from "@medusajs/types";
import { X } from "lucide-react";
import { useState, type FormEvent } from "react";

/** Adds and removes promo codes, for products or for delivery. */
export function PromoCode({ cart }: { cart: HttpTypes.StoreCart }) {
  const [code, setCode] = useState("");
  const apply = useApplyPromotion();
  const remove = useRemovePromotion();

  // Automatic offers have no code to type or remove
  const codes = cart.promotions.flatMap((promotion) =>
    promotion.code && !promotion.is_automatic ? promotion.code : [],
  );
  const isBusy = apply.isPending || remove.isPending;
  const error = apply.error ?? remove.error;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isBusy || !code.trim()) return;
    remove.reset();
    apply.mutate(code.trim(), { onSuccess: () => setCode("") });
  };

  return (
    <div className="border-t border-hairline-soft py-4 space-y-3 font-sans">
      <form method="post" onSubmit={handleSubmit} className="space-y-2">
        <label
          htmlFor="checkout-promo-code"
          className="block text-xs font-bold text-ink"
        >
          Promo code
        </label>
        <div className="flex items-center gap-2">
          <input
            id="checkout-promo-code"
            type="text"
            autoComplete="off"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Discount or free delivery"
            className="min-w-0 flex-1 h-10 rounded-full border border-border bg-cloud/10 px-4 text-xs placeholder:text-mute focus:outline-none focus:border-ink transition-colors"
          />
          <Button
            type="submit"
            disabled={isBusy || !code.trim()}
            className="rounded-full bg-ink hover:bg-charcoal text-canvas px-5 h-10 text-xs font-semibold"
          >
            {apply.isPending ? "Applying..." : "Apply"}
          </Button>
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs font-medium text-sale">
          {error.message}
        </p>
      )}

      {codes.length > 0 && (
        <ul aria-label="Promo codes in use" className="flex flex-wrap gap-2">
          {codes.map((used) => (
            <li
              key={used}
              className="flex items-center gap-1 rounded-full bg-cloud pl-3 text-xs font-semibold text-ink"
            >
              <span className="break-all">{used}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove promo code ${used}`}
                disabled={isBusy}
                onClick={() => {
                  apply.reset();
                  remove.mutate(used);
                }}
                className="rounded-full h-8 w-8"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

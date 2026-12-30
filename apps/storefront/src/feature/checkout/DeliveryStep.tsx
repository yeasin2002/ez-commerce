"use client";

import { Button } from "@/components/ui/button";
import { setShippingMethod } from "@lib/data/cart";
import { convertToLocale } from "@lib/util/money";
import { HttpTypes } from "@medusajs/types";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StepError, stepButtonClass } from "./StepCard";

interface DeliveryStepProps {
  cart: HttpTypes.StoreCart;
  options: HttpTypes.StoreCartShippingOption[] | null;
  selectedId?: string;
  onContinue: () => void;
  // Keeps this step open while the customer compares options.
  onSelect: () => void;
}

export function DeliveryStep({
  cart,
  options,
  selectedId,
  onContinue,
  onSelect,
}: DeliveryStepProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!options) {
    return (
      <div className="space-y-4">
        <StepError message="We couldn't load the delivery options." />
        <Button
          type="button"
          disabled={isPending}
          onClick={() => startTransition(() => router.refresh())}
          className={stepButtonClass}
        >
          {isPending ? "Loading..." : "Try again"}
        </Button>
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <p role="alert" className="text-xs text-ink font-sans leading-relaxed">
        {cart.shipping_address?.country_code === "bd"
          ? "No delivery option is available for this address. Please check the district."
          : "Sorry, we can't deliver to this country. Delivery is only available in Bangladesh."}
      </p>
    );
  }

  const choose = (optionId: string) => {
    if (isPending || optionId === selectedId) return;
    onSelect();
    setPendingId(optionId);
    setError(null);
    startTransition(async () => {
      try {
        const result = await setShippingMethod(optionId);
        if (!result.success) setError(result.error);
      } catch {
        setError("We couldn't save your delivery method. Please try again.");
      }
    });
  };

  const checkedId = isPending ? pendingId : selectedId;

  return (
    <div className="space-y-4">
      <fieldset className="space-y-3" disabled={isPending}>
        <legend className="sr-only">Delivery method</legend>
        {options.map((option) => (
          <label
            key={option.id}
            className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
              checkedId === option.id
                ? "border-ink bg-cloud/30"
                : "border-hairline-soft hover:border-ink/50"
            }`}
          >
            <input
              type="radio"
              name="delivery"
              checked={checkedId === option.id}
              onChange={() => choose(option.id)}
              className="accent-ink h-4 w-4 shrink-0"
            />
            <span className="flex-1 min-w-0 font-sans">
              <span className="block text-xs font-bold text-ink">
                {option.name}
              </span>
              <span className="block text-[11px] text-mute mt-0.5">
                {option.type?.description}
              </span>
            </span>
            <span className="text-xs font-bold text-ink font-sans">
              {convertToLocale({
                amount: option.amount,
                currency_code: cart.currency_code,
              })}
            </span>
          </label>
        ))}
      </fieldset>

      <StepError message={error} />

      <div className="flex justify-end">
        <Button
          type="button"
          disabled={isPending || !selectedId}
          onClick={onContinue}
          className={stepButtonClass}
        >
          {isPending ? "Saving..." : "Continue to payment"}
        </Button>
      </div>
    </div>
  );
}

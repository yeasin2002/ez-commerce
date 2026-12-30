"use client";

import { Button } from "@/components/ui/button";
import { selectPaymentProvider } from "@lib/data/cart";
import { HttpTypes } from "@medusajs/types";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StepError, stepButtonClass } from "./StepCard";
import { PAYMENT_LABELS } from "./steps";

interface PaymentStepProps {
  providers: HttpTypes.StorePaymentProvider[] | null;
  selectedId?: string;
  onSaved: () => void;
}

export function PaymentStep({
  providers,
  selectedId,
  onSaved,
}: PaymentStepProps) {
  const router = useRouter();
  const available = providers?.filter(({ id }) => id in PAYMENT_LABELS) ?? [];
  const [providerId, setProviderId] = useState(selectedId ?? available[0]?.id);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (available.length === 0) {
    return (
      <div className="space-y-4">
        <StepError message="No payment method is available right now." />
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

  const save = () => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await selectPaymentProvider(providerId);
        if (result.success) {
          onSaved();
        } else {
          setError(result.error);
        }
      } catch {
        setError("We couldn't save your payment method. Please try again.");
      }
    });
  };

  return (
    <div className="space-y-4">
      <fieldset className="space-y-3" disabled={isPending}>
        <legend className="sr-only">Payment method</legend>
        {available.map(({ id }) => (
          <label
            key={id}
            className={`flex items-center gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
              providerId === id
                ? "border-ink bg-cloud/30"
                : "border-hairline-soft hover:border-ink/50"
            }`}
          >
            <input
              type="radio"
              name="payment"
              checked={providerId === id}
              onChange={() => setProviderId(id)}
              className="accent-ink h-4 w-4 shrink-0"
            />
            <span className="font-sans">
              <span className="block text-xs font-bold text-ink">
                {PAYMENT_LABELS[id]}
              </span>
              <span className="block text-[11px] text-mute mt-0.5">
                Pay in cash when your order is delivered.
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <StepError message={error} />

      <div className="flex justify-end">
        <Button
          type="button"
          disabled={isPending}
          onClick={save}
          className={stepButtonClass}
        >
          {isPending ? "Saving..." : "Review order"}
        </Button>
      </div>
    </div>
  );
}

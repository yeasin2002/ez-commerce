"use client";

import { Button } from "@/components/ui/button";
import { placeOrder } from "@lib/data/cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { useQueryClient } from "@tanstack/react-query";
import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { StepError, stepButtonClass } from "./StepCard";

export function PlaceOrderButton({
  countryCode,
  label,
}: {
  countryCode: string;
  label: string;
}) {
  const queryClient = useQueryClient();
  const isSubmitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleClick = () => {
    // Blocks a second click that arrives before the button is disabled.
    if (isSubmitting.current) return;
    isSubmitting.current = true;
    setError(null);

    startTransition(async () => {
      try {
        const result = await placeOrder(countryCode);
        setError(result.error);
      } catch (e) {
        // Success redirects to the confirmation page by throwing.
        queryClient.removeQueries({ queryKey: CART_QUERY_KEY });
        unstable_rethrow(e);
        setError(
          "We lost the connection while placing your order. Please try again. This won't create a second order.",
        );
      }
      isSubmitting.current = false;
    });
  };

  return (
    <div className="space-y-3">
      <StepError message={error} />
      <Button
        type="button"
        disabled={isPending}
        onClick={handleClick}
        className={`${stepButtonClass} w-full h-12`}
      >
        {isPending ? "Please wait..." : label}
      </Button>
    </div>
  );
}

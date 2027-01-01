"use client";

import { Button } from "@/components/ui/button";
import { payOnline, placeOrder } from "@lib/data/cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { useQueryClient } from "@tanstack/react-query";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { StepError, stepButtonClass } from "./StepCard";

export function PlaceOrderButton({
  countryCode,
  label,
  isOnline = false,
}: {
  countryCode: string;
  label: string;
  isOnline?: boolean;
}) {
  const queryClient = useQueryClient();
  const isSubmitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [canPayAgain, setCanPayAgain] = useState(false);
  const [isPending, startTransition] = useTransition();

  // "Back" on the payment page can restore this page as it was, with a disabled button
  useEffect(() => {
    const reload = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", reload);
    return () => window.removeEventListener("pageshow", reload);
  }, []);

  const handleClick = () => {
    // Blocks a second click that arrives before the button is disabled.
    if (isSubmitting.current) return;
    isSubmitting.current = true;
    setError(null);

    startTransition(async () => {
      try {
        const result = await (isOnline
          ? payOnline(countryCode, canPayAgain)
          : placeOrder(countryCode));
        if (result.success) {
          window.location.assign(result.paymentUrl);
          // Stays disabled until the browser has left for the payment page
          await new Promise(() => {});
          return;
        }
        setError(result.error);
        setCanPayAgain("canPayAgain" in result && !!result.canPayAgain);
      } catch (e) {
        // Success redirects to the confirmation page by throwing.
        queryClient.removeQueries({ queryKey: CART_QUERY_KEY });
        unstable_rethrow(e);
        setError(
          isOnline
            ? "We lost the connection. You haven't been charged yet. Please try again."
            : "We lost the connection while placing your order. Please try again. This won't create a second order.",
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
        {isPending ? "Please wait..." : canPayAgain ? "Pay again" : label}
      </Button>
    </div>
  );
}

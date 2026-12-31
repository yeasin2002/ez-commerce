"use client";

import { Button } from "@/components/ui/button";
import { confirmOnlinePayment, type PaymentResult } from "@lib/data/cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { stepButtonClass } from "./StepCard";

const CHECK_EVERY_MS = 4000;
const MAX_CHECKS = 15;

type State = Exclude<PaymentResult["status"], "completed"> | "checking";

const MESSAGES: Record<State, { title: string; text: string }> = {
  checking: {
    title: "Checking your payment",
    text: "Please wait a moment and keep this page open. Don't pay again.",
  },
  waiting: {
    title: "Your payment isn't confirmed yet",
    text: "This can take a few minutes. We place your order as soon as the payment is confirmed, even if you close this page. If you paid, please don't pay again.",
  },
  failed: {
    title: "Payment not completed",
    text: "Your payment didn't go through, so we haven't placed an order. Your cart is still here, and you can try again or choose another payment method.",
  },
  refund: {
    title: "We couldn't place your order",
    text: "We received your payment, but an item sold out or your cart changed in the meantime. We will send your money back. Please keep the payment reference below.",
  },
  refunded: {
    title: "Your payment was refunded",
    text: "We couldn't place your order, so we sent your money back. It can take a few days to reach you.",
  },
  unknown: {
    title: "We couldn't find this payment",
    text: "Please check the address of this page. If you paid, contact us and we will look for your payment.",
  },
  error: {
    title: "We couldn't check your payment",
    text: "Please check your connection and try again. If you paid, we place your order anyway, so please don't pay again.",
  },
};

interface PaymentReturnProps {
  paymentId: string;
  /** The gateway reported a failed or cancelled payment. Only a hint: we ask it ourselves. */
  wasStopped: boolean;
  countryCode: string;
}

// The browser leaves out our cookies when it arrives from the payment page, but not for requests
// this page makes. That is why the result is loaded here and not on the server.
export function PaymentReturn({
  paymentId,
  wasStopped,
  countryCode,
}: PaymentReturnProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>("checking");
  const [round, setRound] = useState(0);

  useEffect(() => {
    let isActive = true;
    let timer: ReturnType<typeof setTimeout>;

    const check = async (count: number) => {
      const result = await confirmOnlinePayment(paymentId, wasStopped).catch(
        (): PaymentResult => ({ status: "error" }),
      );
      if (!isActive) return;

      if (result.status === "completed") {
        queryClient.removeQueries({ queryKey: CART_QUERY_KEY });
        router.replace(`/${countryCode}/order/${result.orderId}/confirmed`);
      } else if (
        ["waiting", "error"].includes(result.status) &&
        count < MAX_CHECKS
      ) {
        timer = setTimeout(() => check(count + 1), CHECK_EVERY_MS);
      } else {
        setState(result.status);
      }
    };
    check(1);

    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [paymentId, wasStopped, countryCode, round, router, queryClient]);

  const { title, text } = MESSAGES[state];

  return (
    <div className="container-page py-16">
      <div className="max-w-md mx-auto bg-canvas border border-hairline-soft rounded-xl p-6 sm:p-8 text-center space-y-5">
        <div role="status" className="space-y-5">
          {state === "checking" && (
            <div
              aria-hidden
              className="h-6 w-6 mx-auto rounded-full border-2 border-hairline-soft border-t-ink animate-spin"
            />
          )}
          <h1 className="text-2xl font-display font-normal uppercase tracking-wider text-ink">
            {title}
          </h1>
          <p className="text-xs text-mute font-sans leading-relaxed">{text}</p>
        </div>

        {state !== "checking" && (
          <>
            <p className="text-xs text-ink font-sans">
              Payment reference:{" "}
              <strong className="break-all">{paymentId}</strong>
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {(state === "waiting" || state === "error") && (
                <Button
                  type="button"
                  className={stepButtonClass}
                  onClick={() => {
                    setState("checking");
                    setRound(round + 1);
                  }}
                >
                  Check again
                </Button>
              )}
              {state === "failed" && (
                <Button asChild className={stepButtonClass}>
                  <Link href={`/${countryCode}/checkout`}>
                    Back to checkout
                  </Link>
                </Button>
              )}
              {state !== "failed" && (
                <Button
                  asChild
                  variant="outline"
                  className="rounded-full h-11 px-6 text-xs"
                >
                  <Link href={`/${countryCode}/contact`}>Contact us</Link>
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

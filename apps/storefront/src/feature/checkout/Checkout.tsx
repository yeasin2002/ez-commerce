"use client";

import { Button } from "@/components/ui/button";
import { continueAsGuest } from "@lib/data/cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { WISHLIST_QUERY_KEY } from "@lib/hooks/use-wishlist";
import { HttpTypes } from "@medusajs/types";
import { useQueryClient } from "@tanstack/react-query";
import { Banknote, RefreshCw, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { AddressStep } from "./AddressStep";
import { DeliveryStep } from "./DeliveryStep";
import { LineItems } from "./LineItems";
import { PaymentStep } from "./PaymentStep";
import { PromoCode } from "./PromoCode";
import { ReviewStep } from "./ReviewStep";
import { StepCard } from "./StepCard";
import {
  getCheckoutStep,
  getSelectedDelivery,
  getSelectedProvider,
} from "./steps";
import { Totals } from "./Totals";

const TRUST_BADGES = [
  {
    icon: ShieldCheck,
    title: "Secure Checkout",
    text: "Your data is encrypted",
  },
  { icon: RefreshCw, title: "Easy Returns", text: "30-day return policy" },
  {
    icon: Banknote,
    title: "Cash on Delivery",
    text: "Pay when your order arrives",
  },
];

const noticeClass =
  "rounded-xl border border-hairline-soft bg-cloud/20 p-4 text-xs text-ink font-sans leading-relaxed";

interface CheckoutProps {
  cart: HttpTypes.StoreCart;
  customer: HttpTypes.StoreCustomer | null;
  isSessionExpired: boolean;
  options: HttpTypes.StoreCartShippingOption[] | null;
  providers: HttpTypes.StorePaymentProvider[] | null;
  countryCode: string;
}

export function Checkout({
  cart,
  customer,
  isSessionExpired,
  options,
  providers,
  countryCode,
}: CheckoutProps) {
  const queryClient = useQueryClient();
  // null follows the first unfinished step, 0 closes every step.
  const [openedStep, setOpenedStep] = useState<number | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [isLeavingAccount, startLeavingAccount] = useTransition();

  // Always derived from the cart, so a step can't be skipped in the browser.
  const reachableStep = getCheckoutStep(cart, options);
  const activeStep =
    openedStep !== null && openedStep <= reachableStep
      ? openedStep
      : reachableStep;

  const delivery = getSelectedDelivery(cart, options);
  const providerId = getSelectedProvider(cart);

  const goToNextStep = () => {
    setOpenedStep(null);
    // The cart page and drawer keep their own copy of the cart.
    queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
  };

  const leaveAccount = () =>
    startLeavingAccount(async () => {
      try {
        const result = await continueAsGuest();
        setWarning(result.success ? (result.warning ?? null) : result.error);
        // Loaded from the account that was just left
        queryClient.removeQueries({ queryKey: WISHLIST_QUERY_KEY });
        goToNextStep();
      } catch {
        setWarning("We couldn't switch to guest checkout. Please try again.");
      }
    });

  const stepProps = (step: number) => ({
    step,
    isActive: !isSessionExpired && activeStep === step,
    isComplete: step < reachableStep,
    isLocked: isSessionExpired || step > reachableStep,
    onToggle: () => setOpenedStep(activeStep === step ? 0 : step),
  });

  const signInLink = (
    <Link
      href={`/${countryCode}/login?next=checkout`}
      className="font-semibold underline underline-offset-4"
    >
      Sign in
    </Link>
  );

  const items = cart.items ?? [];
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const isOtherRegion = !cart.region?.countries?.some(
    ({ iso_2 }) => iso_2 === countryCode,
  );

  return (
    <div className="container-page py-8 lg:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="pb-3 border-b border-hairline-soft">
            <h1 className="text-4xl sm:text-5xl font-display font-normal uppercase tracking-wider text-ink">
              Checkout
            </h1>
            <p className="text-xs text-mute mt-1 font-sans">
              Complete your order in a few simple steps.
              {!customer && !isSessionExpired && (
                <> Have an account? {signInLink}</>
              )}
            </p>
          </div>

          {isSessionExpired && (
            <div role="alert" className={noticeClass}>
              <p>
                Your session has expired. Your cart is safe. {signInLink} again,
                or continue as a guest.
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={isLeavingAccount}
                onClick={leaveAccount}
                className="rounded-full mt-3 text-xs px-4"
              >
                Continue as guest
              </Button>
            </div>
          )}

          {isOtherRegion && (
            <p role="alert" className={noticeClass}>
              Your cart is for {cart.region?.name}, so this order can only be
              delivered there.
            </p>
          )}

          {warning && (
            <p role="alert" className={noticeClass}>
              {warning}
            </p>
          )}

          <StepCard title="Shipping Address" {...stepProps(1)}>
            <AddressStep
              cart={cart}
              customer={customer}
              countryCode={countryCode}
              onSaved={(message) => {
                setWarning(message ?? null);
                goToNextStep();
              }}
            />
          </StepCard>

          <StepCard title="Delivery Method" {...stepProps(2)}>
            <DeliveryStep
              cart={cart}
              options={options}
              selectedId={delivery?.id}
              onContinue={goToNextStep}
              onSelect={() => setOpenedStep(2)}
            />
          </StepCard>

          <StepCard title="Payment Method" {...stepProps(3)}>
            <PaymentStep
              cart={cart}
              providers={providers}
              selectedId={providerId}
              onSaved={goToNextStep}
            />
          </StepCard>

          <StepCard title="Review & Place Order" {...stepProps(4)}>
            {delivery && providerId && (
              <ReviewStep
                cart={cart}
                delivery={delivery}
                providerId={providerId}
                countryCode={countryCode}
              />
            )}
          </StepCard>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 mt-8 border-t border-hairline-soft">
            {TRUST_BADGES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="p-2 bg-cloud rounded-lg text-ink/80">
                  <Icon className="h-5 w-5 stroke-[1.5]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-ink uppercase tracking-wide font-sans">
                    {title}
                  </h4>
                  <p className="text-[10px] text-mute mt-0.5 font-sans leading-relaxed">
                    {text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-canvas border border-hairline-soft rounded-xl p-6 shadow-sm">
            <div className="flex items-baseline justify-between border-b border-hairline-soft pb-4">
              <h2 className="text-2xl font-display font-normal uppercase tracking-wider text-ink">
                Order Summary
              </h2>
              <span className="text-xs text-mute font-semibold font-sans">
                {itemCount} {itemCount === 1 ? "Item" : "Items"}
              </span>
            </div>
            <div className="max-h-[350px] overflow-y-auto pr-1">
              <LineItems items={items} currencyCode={cart.currency_code} />
            </div>
            {!isSessionExpired && <PromoCode cart={cart} />}
            <Totals totals={cart} hasDelivery={!!delivery} />
          </div>
        </div>
      </div>
    </div>
  );
}

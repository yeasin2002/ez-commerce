"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveCheckoutAddress } from "@lib/data/cart";
import { HttpTypes } from "@medusajs/types";
import { Check } from "lucide-react";
import React, { useState, useTransition } from "react";
import { Resolver, useForm } from "react-hook-form";
import { AddressFields } from "./AddressFields";
import { AddressLines } from "./AddressLines";
import {
  AddressForm,
  CheckoutForm,
  checkoutSchema,
  hasCompleteAddress,
  toAddressForm,
} from "./schema";
import { StepError, stepButtonClass } from "./StepCard";

const Checkbox = ({
  label,
  ...props
}: React.ComponentPropsWithRef<"input"> & { label: string }) => (
  <label className="flex items-center group cursor-pointer select-none">
    <span className="relative flex items-center justify-center">
      <input
        type="checkbox"
        className="peer h-4.5 w-4.5 appearance-none rounded border border-border bg-canvas checked:bg-ink checked:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink transition-all cursor-pointer"
        {...props}
      />
      <Check className="absolute h-3 w-3 text-canvas scale-0 peer-checked:scale-100 transition-transform pointer-events-none stroke-[3]" />
    </span>
    <span className="text-xs font-semibold text-ink ml-2.5 font-sans">
      {label}
    </span>
  </label>
);

const isSameAddress = (a: AddressForm, b: AddressForm) =>
  (Object.keys(a) as (keyof AddressForm)[]).every((key) => a[key] === b[key]);

interface AddressStepProps {
  cart: HttpTypes.StoreCart;
  customer: HttpTypes.StoreCustomer | null;
  countryCode: string;
  onSaved: (warning?: string) => void;
}

export function AddressStep({
  cart,
  customer,
  countryCode,
  onSaved,
}: AddressStepProps) {
  const countries = cart.region?.countries ?? [];
  const defaultCountry =
    countries.find(({ iso_2 }) => iso_2 === countryCode)?.iso_2 ??
    countries[0]?.iso_2 ??
    "";

  // Only addresses in the cart's region can be used for this order.
  const savedAddresses = (customer?.addresses ?? []).filter((address) =>
    countries.some(({ iso_2 }) => iso_2 === address.country_code),
  );
  const defaultSaved = hasCompleteAddress(cart)
    ? undefined
    : savedAddresses.find((address) => address.is_default_shipping);

  const [selectedId, setSelectedId] = useState(defaultSaved?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const initialShipping = toAddressForm(
    defaultSaved ??
      (cart.shipping_address?.address_1 ? cart.shipping_address : customer),
    defaultCountry,
  );
  const initialBilling = toAddressForm(cart.billing_address, defaultCountry);
  const billingSameAsShipping =
    !cart.billing_address?.address_1 ||
    isSameAddress(
      initialBilling,
      toAddressForm(cart.shipping_address, defaultCountry),
    );

  const form = useForm<CheckoutForm>({
    // The schema keeps `billing` loose because it is optional.
    resolver: zodResolver(checkoutSchema) as unknown as Resolver<CheckoutForm>,
    defaultValues: {
      email: cart.email || customer?.email || "",
      shipping: initialShipping,
      billingSameAsShipping,
      billing: billingSameAsShipping
        ? toAddressForm(null, defaultCountry)
        : initialBilling,
      saveDefault: false,
    },
  });
  const {
    register,
    formState: { errors },
  } = form;
  const [showBilling, setShowBilling] = useState(!billingSameAsShipping);

  const chooseAddress = (address: HttpTypes.StoreCustomerAddress | null) => {
    setSelectedId(address?.id ?? null);
    form.setValue("shipping", toAddressForm(address, defaultCountry));
    form.clearErrors("shipping");
    if (address && !form.getValues("shipping.province")) {
      form.setError("shipping.province", {
        message: "Please choose a district",
      });
    }
  };

  const onSubmit = (values: CheckoutForm) => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await saveCheckoutAddress(values);
        if (result.success) {
          onSaved(result.warning);
        } else {
          setError(result.error);
        }
      } catch {
        setError("We couldn't save your address. Please try again.");
      }
    });
  };

  const addressButtonClass = (isSelected: boolean) =>
    `text-left rounded-xl border p-4 text-xs font-sans cursor-pointer transition-colors ${
      isSelected
        ? "border-ink bg-cloud/30"
        : "border-hairline-soft hover:border-ink/50"
    }`;

  return (
    <form
      method="post"
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
      {savedAddresses.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {savedAddresses.map((address) => (
            <button
              key={address.id}
              type="button"
              aria-pressed={selectedId === address.id}
              onClick={() => chooseAddress(address)}
              className={addressButtonClass(selectedId === address.id)}
            >
              <AddressLines address={address} />
            </button>
          ))}
          <button
            type="button"
            aria-pressed={selectedId === null}
            onClick={() => chooseAddress(null)}
            className={addressButtonClass(selectedId === null)}
          >
            Use another address
          </button>
        </div>
      )}

      <CommonInput
        label="Email Address"
        type="email"
        placeholder="Enter email address"
        error={errors.email}
        {...register("email")}
      />

      <AddressFields form={form} prefix="shipping" countries={countries} />

      <Checkbox
        label="Billing address is the same"
        {...register("billingSameAsShipping", {
          onChange: (e) => setShowBilling(!e.target.checked),
        })}
      />

      {showBilling && (
        <div className="space-y-4 border-t border-hairline-soft pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink font-sans">
            Billing address
          </h3>
          <AddressFields form={form} prefix="billing" countries={countries} />
        </div>
      )}

      <StepError message={error} />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-3">
        {customer ? (
          <Checkbox
            label="Save as default address"
            {...register("saveDefault")}
          />
        ) : (
          <span />
        )}
        <Button
          type="submit"
          disabled={isPending}
          className={`${stepButtonClass} self-end sm:self-auto`}
        >
          {isPending ? "Saving..." : "Continue to delivery"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { CommonInput } from "@/components/shared";
import { BD_DISTRICTS } from "@lib/util/bd-districts";
import { HttpTypes } from "@medusajs/types";
import { ChevronDown } from "lucide-react";
import React from "react";
import { UseFormReturn, useWatch } from "react-hook-form";
import { CheckoutForm } from "./schema";

interface SelectFieldProps extends React.ComponentPropsWithRef<"select"> {
  label: string;
  error?: string;
}

function SelectField({ label, error, children, ...props }: SelectFieldProps) {
  return (
    <div className="space-y-1.5 w-full">
      <label
        htmlFor={props.name}
        className="text-[11px] font-bold uppercase tracking-wider text-mute"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={props.name}
          aria-invalid={!!error}
          className="w-full h-11 rounded-full border border-border bg-cloud/10 pl-5 pr-10 text-xs text-foreground focus:outline-none focus:border-ink transition-colors appearance-none cursor-pointer font-sans aria-invalid:border-sale"
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-mute pointer-events-none" />
      </div>
      {error && (
        <span className="text-[10px] font-semibold text-sale block mt-1">
          {error}
        </span>
      )}
    </div>
  );
}

interface AddressFieldsProps {
  form: UseFormReturn<CheckoutForm>;
  prefix: "shipping" | "billing";
  countries: HttpTypes.StoreRegionCountry[];
}

export function AddressFields({ form, prefix, countries }: AddressFieldsProps) {
  const { register, control, formState, setValue } = form;
  const errors = formState.errors[prefix];
  const countryCode = useWatch({ control, name: `${prefix}.countryCode` });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CommonInput
          label="Full Name"
          placeholder="Enter your full name"
          error={errors?.fullName}
          {...register(`${prefix}.fullName`)}
        />
        <CommonInput
          label="Phone Number"
          type="tel"
          placeholder="Enter phone number"
          error={errors?.phone}
          {...register(`${prefix}.phone`)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CommonInput
          label="Address Line 1"
          placeholder="House, road, area"
          error={errors?.address1}
          {...register(`${prefix}.address1`)}
        />
        <CommonInput
          label="Address Line 2 (Optional)"
          placeholder="Apartment, suite, unit, etc."
          error={errors?.address2}
          {...register(`${prefix}.address2`)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-5">
          <CommonInput
            label="City"
            placeholder="City"
            error={errors?.city}
            {...register(`${prefix}.city`)}
          />
        </div>
        <div className="md:col-span-4">
          {countryCode === "bd" ? (
            <SelectField
              label="District"
              error={errors?.province?.message}
              {...register(`${prefix}.province`)}
            >
              <option value="">Select district</option>
              {BD_DISTRICTS.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </SelectField>
          ) : (
            <CommonInput
              label="State / Province"
              placeholder="State / Province"
              error={errors?.province}
              {...register(`${prefix}.province`)}
            />
          )}
        </div>
        <div className="md:col-span-3">
          <CommonInput
            label="Postcode"
            placeholder="Postcode"
            error={errors?.postalCode}
            {...register(`${prefix}.postalCode`)}
          />
        </div>
      </div>

      <SelectField
        label="Country / Region"
        error={errors?.countryCode?.message}
        {...register(`${prefix}.countryCode`, {
          onChange: () => setValue(`${prefix}.province`, ""),
        })}
      >
        {countries.map((country) => (
          <option key={country.iso_2} value={country.iso_2}>
            {country.display_name}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

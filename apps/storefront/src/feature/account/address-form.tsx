"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { addCustomerAddress, updateCustomerAddress } from "@/lib/data/customer";
import { BD_DISTRICTS } from "@/lib/util/bd-districts";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { HttpTypes } from "@medusajs/types";
import { IconX } from "@tabler/icons-react";
import { AlertCircle } from "lucide-react";
import * as React from "react";
import { FieldError, useForm, useWatch } from "react-hook-form";
import * as z from "zod";
import { FormMessage, type FormMessageValue } from "./form-message";
import { joinFullName, splitFullName } from "./full-name";

export type CountryOption = { code: string; name: string };

const isDistrictCode = (value?: string | null) =>
  BD_DISTRICTS.some((district) => district.code === value);

const addressSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Full name is required")
      .min(3, "Full name must be at least 3 characters"),
    phone: z
      .string()
      .trim()
      .min(1, "Phone number is required")
      .regex(/^\+?[0-9\s-]{8,20}$/, "Please enter a valid phone number"),
    address1: z
      .string()
      .trim()
      .min(1, "Address is required")
      .min(5, "Please enter a descriptive address"),
    address2: z.string(),
    city: z.string().trim().min(1, "City is required"),
    province: z.string().trim(),
    postalCode: z
      .string()
      .trim()
      .min(1, "Postcode is required")
      .min(4, "Postcode must be at least 4 characters"),
    countryCode: z.string().min(1, "Country is required"),
    isDefaultShipping: z.boolean(),
    isDefaultBilling: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.countryCode === "bd" && !isDistrictCode(data.province)) {
      ctx.addIssue({
        code: "custom",
        path: ["province"],
        message: "Please select a district",
      });
    } else if (!data.province) {
      ctx.addIssue({
        code: "custom",
        path: ["province"],
        message: "State / Division is required",
      });
    }
  });

type AddressFormData = z.infer<typeof addressSchema>;

interface SelectFieldProps extends Omit<
  React.ComponentProps<"select">,
  "size"
> {
  label: string;
  error?: FieldError;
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
      <NativeSelect
        id={props.name}
        aria-invalid={!!error}
        className={cn(
          "w-full [&_select]:h-11 [&_select]:rounded-full [&_select]:border-hairline-soft [&_select]:bg-cloud/10 [&_select]:px-5 [&_select]:text-xs [&_select]:focus:border-ink",
          error && "[&_select]:border-sale [&_select]:bg-sale/5",
        )}
        {...props}
      >
        {children}
      </NativeSelect>
      {error && (
        <span className="text-[10px] font-semibold text-sale flex items-center gap-1 mt-1">
          <AlertCircle className="h-3 w-3 shrink-0" />
          {error.message}
        </span>
      )}
    </div>
  );
}

interface AddressFormProps {
  address: HttpTypes.StoreCustomerAddress | null;
  countries: CountryOption[];
  defaultCountryCode: string;
  onClose: () => void;
}

export function AddressForm({
  address,
  countries,
  defaultCountryCode,
  onClose,
}: AddressFormProps) {
  const [message, setMessage] = React.useState<FormMessageValue>(null);

  const savedCountry = address?.country_code?.toLowerCase();
  const savedProvince = address?.province ?? "";

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormData>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      fullName: joinFullName(address ?? undefined),
      phone: address?.phone ?? "",
      address1: address?.address_1 ?? "",
      address2: address?.address_2 ?? "",
      city: address?.city ?? "",
      // Shipping rates match the exact district code, so any other saved value
      // is dropped and the customer has to choose a district.
      province:
        savedCountry === "bd" && !isDistrictCode(savedProvince)
          ? ""
          : savedProvince,
      postalCode: address?.postal_code ?? "",
      countryCode: savedCountry ?? defaultCountryCode,
      isDefaultShipping: address?.is_default_shipping ?? false,
      isDefaultBilling: address?.is_default_billing ?? false,
    },
  });

  const countryCode = useWatch({ control, name: "countryCode" });

  const onSubmit = async (data: AddressFormData) => {
    setMessage(null);

    const { first_name, last_name } = splitFullName(data.fullName);
    const formData = new FormData();
    formData.set("first_name", first_name);
    formData.set("last_name", last_name);
    formData.set("phone", data.phone);
    formData.set("address_1", data.address1);
    formData.set("address_2", data.address2);
    formData.set("city", data.city);
    formData.set("province", data.province);
    formData.set("postal_code", data.postalCode);
    formData.set("country_code", data.countryCode);
    formData.set("is_default_shipping", String(data.isDefaultShipping));
    formData.set("is_default_billing", String(data.isDefaultBilling));

    try {
      const result = address
        ? await updateCustomerAddress({ addressId: address.id }, formData)
        : await addCustomerAddress({}, formData);

      if (result.success) {
        onClose();
      } else {
        setMessage({ type: "error", text: result.error! });
      }
    } catch {
      setMessage({
        type: "error",
        text: "We couldn't reach the store. Please try again.",
      });
    }
  };

  return (
    <div className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6 space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between border-b border-hairline-soft/80 pb-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-ink dark:text-canvas font-sans">
          {address ? "Edit Address" : "Add New Address"}
        </h3>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="text-mute hover:text-ink dark:hover:text-canvas transition-colors cursor-pointer"
        >
          <IconX size={18} />
        </button>
      </div>

      <form
        method="post"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-5"
      >
        {/* Full Name & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CommonInput
            label="Full Name"
            placeholder="Receiver name"
            error={errors.fullName}
            {...register("fullName")}
          />
          <CommonInput
            label="Phone Number"
            type="tel"
            placeholder="Receiver phone number"
            error={errors.phone}
            {...register("phone")}
          />
        </div>

        {/* Address Line 1 & Line 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CommonInput
            label="Address Line 1"
            placeholder="House, road, block, area"
            error={errors.address1}
            {...register("address1")}
          />
          <CommonInput
            label="Address Line 2 (Optional)"
            placeholder="Apartment, unit, suite"
            error={errors.address2}
            {...register("address2")}
          />
        </div>

        {/* City, District or State, Postcode */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <CommonInput
            label="City"
            placeholder="City"
            error={errors.city}
            {...register("city")}
          />
          {countryCode === "bd" ? (
            <SelectField
              key="district"
              label="District"
              error={errors.province}
              {...register("province")}
            >
              <NativeSelectOption value="">
                Select a district
              </NativeSelectOption>
              {BD_DISTRICTS.map((district) => (
                <NativeSelectOption key={district.code} value={district.code}>
                  {district.name}
                </NativeSelectOption>
              ))}
            </SelectField>
          ) : (
            <CommonInput
              key="state"
              label="State / Division"
              placeholder="State or Division"
              error={errors.province}
              {...register("province")}
            />
          )}
          <CommonInput
            label="Postal Code"
            placeholder="Postcode"
            error={errors.postalCode}
            {...register("postalCode")}
          />
        </div>

        {/* Country */}
        <SelectField
          label="Country"
          error={errors.countryCode}
          {...register("countryCode", {
            onChange: () => setValue("province", ""),
          })}
        >
          {countries.map((country) => (
            <NativeSelectOption key={country.code} value={country.code}>
              {country.name}
            </NativeSelectOption>
          ))}
        </SelectField>

        {/* Options boxes */}
        <div className="flex flex-col sm:flex-row gap-4 pt-2">
          <label className="flex items-center group cursor-pointer select-none">
            <input
              type="checkbox"
              className="peer h-4.5 w-4.5 appearance-none rounded border border-border bg-canvas checked:bg-ink checked:border-ink focus:outline-none transition-all cursor-pointer"
              {...register("isDefaultShipping")}
            />
            <span className="text-xs font-semibold text-ink dark:text-canvas ml-2.5 font-sans">
              Set as default shipping address
            </span>
          </label>

          <label className="flex items-center group cursor-pointer select-none">
            <input
              type="checkbox"
              className="peer h-4.5 w-4.5 appearance-none rounded border border-border bg-canvas checked:bg-ink checked:border-ink focus:outline-none transition-all cursor-pointer"
              {...register("isDefaultBilling")}
            />
            <span className="text-xs font-semibold text-ink dark:text-canvas ml-2.5 font-sans">
              Set as default billing address
            </span>
          </label>
        </div>

        <FormMessage message={message} />

        {/* Actions button */}
        <div className="flex gap-3 pt-4 border-t border-hairline-soft/85">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="rounded-full bg-ink hover:bg-charcoal text-canvas px-6 py-2.5 text-xs font-semibold uppercase tracking-wider border-none h-11 cursor-pointer font-sans"
          >
            {isSubmitting ? "Saving..." : "Save Address"}
          </Button>
          <Button
            type="button"
            onClick={onClose}
            className="rounded-full bg-cloud dark:bg-zinc-900 text-ink dark:text-canvas hover:bg-cloud/70 dark:hover:bg-zinc-800 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider border-none h-11 cursor-pointer font-sans"
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

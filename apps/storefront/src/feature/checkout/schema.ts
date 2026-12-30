import { BD_DISTRICTS } from "@lib/util/bd-districts";
import { HttpTypes } from "@medusajs/types";
import * as z from "zod";

const addressFields = {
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
    .min(1, "Address Line 1 is required")
    .min(5, "Address must be more descriptive"),
  address2: z.string().trim(),
  city: z.string().trim().min(1, "City is required"),
  province: z.string().trim().min(1, "Please choose a district or state"),
  postalCode: z
    .string()
    .trim()
    .min(1, "Postcode is required")
    .min(4, "Postcode must be at least 4 characters"),
  countryCode: z.string().min(1, "Country is required"),
};

// Delivery rates in Bangladesh depend on the exact district code.
export const addressSchema = z
  .object(addressFields)
  .refine(
    (address) =>
      address.countryCode !== "bd" ||
      BD_DISTRICTS.some(({ code }) => code === address.province),
    { path: ["province"], message: "Please choose a district" },
  );

export type AddressForm = z.infer<typeof addressSchema>;

export const checkoutSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Email address is required")
      .email("Please enter a valid email address"),
    shipping: addressSchema,
    billingSameAsShipping: z.boolean(),
    // Only validated when it differs from the shipping address.
    billing: z.record(z.string(), z.string()),
    saveDefault: z.boolean(),
  })
  .superRefine((form, ctx) => {
    if (form.billingSameAsShipping) return;
    const result = addressSchema.safeParse(form.billing);
    result.error?.issues.forEach(({ path, message }) =>
      ctx.addIssue({ code: "custom", path: ["billing", ...path], message }),
    );
  });

export type CheckoutForm = Omit<z.infer<typeof checkoutSchema>, "billing"> & {
  billing: AddressForm;
};

// The shared fields of cart, order and saved addresses.
export type MedusaAddress = Partial<
  Record<
    | "first_name"
    | "last_name"
    | "phone"
    | "address_1"
    | "address_2"
    | "city"
    | "province"
    | "postal_code"
    | "country_code",
    string | null
  >
>;

// Older saved addresses may hold a district name or free text. A known district
// becomes its code; anything else is left empty so the customer chooses one.
const toDistrictCode = (province: string) =>
  BD_DISTRICTS.find(
    ({ code, name }) =>
      code === province.toUpperCase() ||
      name.toLowerCase() === province.toLowerCase(),
  )?.code ?? "";

export const toAddressForm = (
  address: MedusaAddress | null | undefined,
  defaultCountry: string,
): AddressForm => {
  const countryCode = address?.country_code || defaultCountry;
  const province = address?.province?.trim() ?? "";

  return {
    fullName: [address?.first_name, address?.last_name]
      .filter(Boolean)
      .join(" "),
    phone: address?.phone ?? "",
    address1: address?.address_1 ?? "",
    address2: address?.address_2 ?? "",
    city: address?.city ?? "",
    province: countryCode === "bd" ? toDistrictCode(province) : province,
    postalCode: address?.postal_code ?? "",
    countryCode,
  };
};

export const toMedusaAddress = (form: AddressForm) => {
  const [firstName, ...rest] = form.fullName.split(/\s+/);

  return {
    first_name: firstName,
    last_name: rest.join(" "),
    phone: form.phone,
    address_1: form.address1,
    address_2: form.address2,
    city: form.city,
    province: form.province,
    postal_code: form.postalCode,
    country_code: form.countryCode,
  };
};

// The province must already be stored as an exact code, so it is not normalised.
export const hasCompleteAddress = (cart: HttpTypes.StoreCart) =>
  !!cart.email &&
  addressSchema.safeParse({
    ...toAddressForm(cart.shipping_address, ""),
    province: cart.shipping_address?.province ?? "",
  }).success;

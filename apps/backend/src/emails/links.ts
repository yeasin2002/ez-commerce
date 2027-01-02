export const storefrontUrl = () =>
  (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/+$/, "");

/** Without a country the storefront picks one and keeps the rest of the link. */
const page = (countryCode: unknown, path: string) => {
  const country =
    typeof countryCode === "string" && /^[a-z]{2}$/i.test(countryCode)
      ? `/${countryCode.toLowerCase()}`
      : "";
  return `${storefrontUrl()}${country}${path}`;
};

export const passwordResetLink = (token: string, countryCode: unknown) =>
  page(countryCode, `/forgot-password?token=${encodeURIComponent(token)}`);

export const productLink = (handle: string, countryCode: unknown) =>
  page(countryCode, `/shop/${encodeURIComponent(handle)}`);

type LinkedOrder = {
  id: string;
  customer?: { has_account?: boolean } | null;
  shipping_address?: { country_code?: string | null } | null;
};

/** Account orders open only after signing in; guests get the confirmation page. */
export const orderLink = ({ id, customer, shipping_address }: LinkedOrder) =>
  page(
    shipping_address?.country_code,
    customer?.has_account ? `/account/orders/details/${id}` : `/order/${id}/confirmed`
  );

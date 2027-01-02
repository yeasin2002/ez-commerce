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

export const restoreCartLink = (token: string, countryCode: unknown) =>
  page(countryCode, `/restore-cart?token=${encodeURIComponent(token)}`);

/** Opening it only shows a page with a button, because mail scanners open links as well. */
export const unsubscribeLink = (token: string) =>
  page(undefined, `/unsubscribe?token=${encodeURIComponent(token)}`);

/** For mail apps with their own unsubscribe button, which call the backend. */
export const oneClickUnsubscribeLink = (token: string) => {
  const backend = (process.env.BACKEND_PUBLIC_URL || "http://localhost:9000").replace(/\/+$/, "");
  return `${backend}/hooks/unsubscribe?token=${encodeURIComponent(token)}`;
};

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

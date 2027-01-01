/** Public address of the storefront, without a slash at the end. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

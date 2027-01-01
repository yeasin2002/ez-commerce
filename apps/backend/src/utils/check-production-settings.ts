const DEFAULT_SECRET = "supersecret";
const SECRETS = ["JWT_SECRET", "COOKIE_SECRET"];
// Used in emails and by payment and courier services. Without them, links would point to localhost.
const ADDRESSES = ["STOREFRONT_URL", "BACKEND_PUBLIC_URL"];

const isPublicAddress = (address?: string) => {
  if (!address || !URL.canParse(address)) return false;
  const { protocol, hostname } = new URL(address);
  return (
    protocol === "https:" &&
    !/^(localhost|.+\.localhost|127\..+|0\.0\.0\.0|\[::1?\])$/.test(hostname)
  );
};

/** Stops a production server that anyone could sign login tokens for, or that sends broken links. */
export const checkProductionSettings = (env: NodeJS.ProcessEnv) => {
  if (env.NODE_ENV !== "production") return;
  const value = (name: string) => env[name]?.trim();

  const secrets = SECRETS.filter((name) => !value(name) || value(name) === DEFAULT_SECRET);
  const addresses = ADDRESSES.filter((name) => !isPublicAddress(value(name)));
  // Otherwise a missing or mistyped value would place real orders for test payments
  const isPaymentModeUnclear =
    !!value("SSLCOMMERZ_STORE_ID") && !["true", "false"].includes(env.SSLCOMMERZ_SANDBOX ?? "");
  const problems = [
    secrets.length &&
      `Set ${secrets.join(" and ")} to a long random value, for example with: openssl rand -hex 32`,
    addresses.length && `Set ${addresses.join(" and ")} to the public https address, not localhost`,
    isPaymentModeUnclear &&
      "Set SSLCOMMERZ_SANDBOX to false to take real money, or to true to only test online payment",
  ].filter(Boolean);

  if (problems.length) throw new Error(`Can't start in production. ${problems.join(". ")}`);
};

const DEFAULT_SECRET = "supersecret";
const SECRETS = ["JWT_SECRET", "COOKIE_SECRET"];
// Used in emails and by payment and courier services. Without them, links would point to localhost.
const ADDRESSES = ["STOREFRONT_URL", "BACKEND_PUBLIC_URL"];

/** Stops a production server that anyone could sign login tokens for, or that sends broken links. */
export const checkProductionSettings = (env: NodeJS.ProcessEnv) => {
  if (env.NODE_ENV !== "production") return;
  const value = (name: string) => env[name]?.trim();

  const secrets = SECRETS.filter((name) => !value(name) || value(name) === DEFAULT_SECRET);
  const addresses = ADDRESSES.filter((name) => !value(name));
  const problems = [
    secrets.length &&
      `Set ${secrets.join(" and ")} to a long random value, for example with: openssl rand -hex 32`,
    addresses.length && `Set ${addresses.join(" and ")} to the public https address`,
  ].filter(Boolean);

  if (problems.length) throw new Error(`Can't start in production. ${problems.join(". ")}`);
};

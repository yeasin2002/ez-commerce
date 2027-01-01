import { checkProductionSettings } from "../check-production-settings";

const complete = {
  NODE_ENV: "production",
  JWT_SECRET: "a1b2",
  COOKIE_SECRET: "c3d4",
  STOREFRONT_URL: "https://shop.example",
  BACKEND_PUBLIC_URL: "https://api.shop.example",
};
const check = (values: Record<string, string | undefined> = {}) =>
  () => checkProductionSettings({ ...complete, ...values } as NodeJS.ProcessEnv);

describe("checkProductionSettings", () => {
  it("accepts complete settings", () => {
    expect(check()).not.toThrow();
  });

  it("refuses missing, empty and default secrets", () => {
    expect(check({ JWT_SECRET: undefined, COOKIE_SECRET: undefined })).toThrow("JWT_SECRET and COOKIE_SECRET");
    expect(check({ JWT_SECRET: " " })).toThrow("JWT_SECRET");
    expect(check({ COOKIE_SECRET: "supersecret" })).toThrow("COOKIE_SECRET");
  });

  it("refuses missing public addresses", () => {
    expect(check({ STOREFRONT_URL: "" })).toThrow("STOREFRONT_URL");
    expect(check({ BACKEND_PUBLIC_URL: undefined })).toThrow("BACKEND_PUBLIC_URL");
  });

  it("refuses addresses that customers can't open safely", () => {
    for (const address of [
      "http://shop.example",
      "shop.example",
      "https://localhost:8000",
      "https://store.localhost",
      "https://127.0.0.1",
      "https://[::1]:9000",
    ]) {
      expect(check({ STOREFRONT_URL: address })).toThrow("STOREFRONT_URL");
      expect(check({ BACKEND_PUBLIC_URL: address })).toThrow("BACKEND_PUBLIC_URL");
    }
    expect(check({ STOREFRONT_URL: "https://localhost-shop.example" })).not.toThrow();
  });

  it("needs a clear choice between test and real payments", () => {
    const online = { SSLCOMMERZ_STORE_ID: "shop" };
    for (const SSLCOMMERZ_SANDBOX of [undefined, "", "False", "0", "no", " false"]) {
      expect(check({ ...online, SSLCOMMERZ_SANDBOX })).toThrow("SSLCOMMERZ_SANDBOX");
    }
    for (const SSLCOMMERZ_SANDBOX of ["true", "false"]) {
      expect(check({ ...online, SSLCOMMERZ_SANDBOX })).not.toThrow();
    }
  });

  it("allows everything outside production", () => {
    expect(() => checkProductionSettings({ NODE_ENV: "development" })).not.toThrow();
  });
});

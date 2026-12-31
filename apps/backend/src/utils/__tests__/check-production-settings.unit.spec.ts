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

  it("allows everything outside production", () => {
    expect(() => checkProductionSettings({ NODE_ENV: "development" })).not.toThrow();
  });
});

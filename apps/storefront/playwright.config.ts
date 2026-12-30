import { defineConfig, devices } from "@playwright/test";

// The tests use the running storefront (8000) and backend (9000).
export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: 3,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:8000",
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Nothing leaves the machine. Product photos on other hosts don't load.
    launchOptions: {
      args: ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost"],
    },
  },
  projects: [
    {
      name: "desktop",
      grepInvert: /@phone-only/,
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
    {
      name: "phone",
      grep: /@phone/,
      use: {
        ...devices["Pixel 7"],
        channel: "chrome",
        viewport: { width: 375, height: 812 },
      },
    },
  ],
});

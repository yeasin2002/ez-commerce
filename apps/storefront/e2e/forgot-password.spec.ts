import { expect, STOREFRONT, test } from "./helpers";

const LINK = "/bd/forgot-password?token=not-a-real-token";

test("a reset link opens on the new password step and hides its token @phone", async ({
  page,
}) => {
  const referers: string[] = [];
  page.on("request", (request) => {
    referers.push(request.headers()["referer"] ?? "");
  });
  const response = await page.goto(LINK);
  expect(response?.headers()["referrer-policy"]).toBe("strict-origin");

  await expect(
    page.getByRole("heading", { name: "Set new password" }),
  ).toBeVisible();
  await expect(page.getByPlaceholder(/^New password/)).toBeVisible();
  await expect(page.getByPlaceholder("Reset token")).toHaveCount(0);
  await expect(page).toHaveURL(`${STOREFRONT}/bd/forgot-password`);

  await page.getByRole("link", { name: "Sign In" }).click();
  await page.waitForURL("/bd/login");
  expect(referers.join()).not.toContain("not-a-real-token");
});

test("an expired or used reset link says so and offers a new one", async ({
  page,
}) => {
  await page.goto(LINK);
  await page.getByPlaceholder(/^New password/).fill("NewPassword1");
  await page.getByRole("button", { name: "Update Password" }).click();
  await expect(
    page.getByText("This reset link has expired or was already used."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Request a new link" }).click();
  await expect(
    page.getByRole("heading", { name: "Reset password" }),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Email address")).toBeVisible();
});

test("a reset link without a country keeps its token", async ({ page }) => {
  await page.goto("/forgot-password?token=not-a-real-token");
  await expect(
    page.getByRole("heading", { name: "Set new password" }),
  ).toBeVisible();
  await expect(page).toHaveURL(`${STOREFRONT}/bd/forgot-password`);
});

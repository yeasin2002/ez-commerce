import {
  api,
  createCart,
  DHAKA,
  expect,
  prepareCart,
  setCart,
  test,
  uniqueEmail,
} from "./helpers";

// The payment itself is tested in the backend against a fake gateway. These tests never open the
// real payment page.

const ONLINE_PAYMENT = "pp_sslcommerz_sslcommerz";

async function isOnlinePaymentEnabled() {
  const { regions } = await api("/store/regions");
  const { id } = regions.find(
    (region: { currency_code: string }) => region.currency_code === "bdt",
  );
  const { payment_providers } = await api(
    `/store/payment-providers?region_id=${id}`,
  );
  return payment_providers.some(
    (provider: { id: string }) => provider.id === ONLINE_PAYMENT,
  );
}

const openPayment = async (page: Parameters<typeof setCart>[0]) => {
  const cartId = await createCart();
  await prepareCart(cartId, { email: uniqueEmail(), delivery: DHAKA.city });
  await setCart(page, cartId);
  await page.goto("/bd/checkout");
  await expect(
    page.getByRole("radio", { name: /Cash on Delivery/ }),
  ).toBeVisible();
};

test("online payment is offered only when the store enabled it (PAY-01)", async ({
  page,
}) => {
  const isEnabled = await isOnlinePaymentEnabled();
  await openPayment(page);
  await expect(page.getByRole("radio", { name: /Online payment/ })).toHaveCount(
    isEnabled ? 1 : 0,
  );
});

test("choosing online payment changes the last step to paying (PAY-02) @phone", async ({
  page,
}) => {
  test.skip(!(await isOnlinePaymentEnabled()), "Online payment is not enabled");
  await openPayment(page);
  const online = page.getByRole("radio", { name: /Online payment/ });
  await online.click();
  await expect(online).toBeChecked();
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByText(/Amount to pay now/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Pay online/ })).toBeEnabled();
  await expect(page.getByRole("button", { name: /^Place order/ })).toBeHidden();
});

test("the return page never shows an order for an unknown payment (PAY-03) @phone", async ({
  page,
}) => {
  await page.goto("/bd/checkout/payment/unknown123?result=success");
  await expect(
    page.getByRole("heading", { name: "We couldn't find this payment" }),
  ).toBeVisible();
  await expect(page.getByText("unknown123")).toBeVisible();
  await expect(page.getByRole("link", { name: "Contact us" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

import type { Page } from "@playwright/test";
import {
  amount,
  cartButton,
  chooseDelivery,
  createCart,
  createCustomer,
  DHAKA,
  completeCheckout,
  expectConfirmation,
  fillAddress,
  findOrders,
  getCookie,
  logIn,
  placeOrderButton,
  prepareCart,
  signIn,
  step,
  SYLHET,
  uniqueEmail,
  setCart,
  expect,
  test,
} from "./helpers";

const toDelivery = (page: Page) =>
  page.getByRole("button", { name: "Continue to delivery" }).click();

const openCheckout = async (page: Page) => {
  await setCart(page, await createCart());
  await page.goto("/bd/checkout");
  await expect(step(page, "Shipping Address")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
};

/** Checkout with address, delivery and payment already chosen. */
const openReview = async (page: Page, email: string) => {
  await openCheckout(page);
  await completeCheckout(page, { ...DHAKA, email }, /Inside Dhaka Standard/);
};

test("every missing field shows its own error and the step stays open (CHK-05) @phone", async ({
  page,
}) => {
  await openCheckout(page);
  await toDelivery(page);
  for (const message of [
    "Email address is required",
    "Full name is required",
    "Phone number is required",
    "Address Line 1 is required",
    "City is required",
    "Please choose a district",
    "Postcode is required",
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
  await expect(step(page, "Shipping Address")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(step(page, "Delivery Method")).toBeDisabled();
});

test("invalid email and phone are rejected (CHK-06)", async ({ page }) => {
  await openCheckout(page);
  await fillAddress(page, { ...DHAKA, email: "a@b", phone: "abcdefghij" });
  await toDelivery(page);
  const phoneError = page.getByText("Please enter a valid phone number");
  await expect(
    page.getByText("Please enter a valid email address"),
  ).toBeVisible();
  await expect(phoneError).toBeVisible();

  await fillAddress(page, { email: uniqueEmail(), phone: "01711000111" });
  await expect(phoneError).toBeHidden();
  for (const phone of ["1234567", "123456789012345678901"]) {
    await fillAddress(page, { phone });
    await toDelivery(page);
    await expect(phoneError).toBeVisible();
  }
  await expect(step(page, "Delivery Method")).toBeDisabled();
});

test("a one-word name can order (CHK-07)", async ({ page }) => {
  const email = uniqueEmail();
  await openCheckout(page);
  await completeCheckout(
    page,
    { ...DHAKA, email, fullName: "Rahim" },
    /Inside Dhaka Standard/,
  );
  await placeOrderButton(page).click();
  await expectConfirmation(page);
  await expect(page.getByText("Rahim", { exact: true })).toHaveCount(2);
  expect(findOrders(email)).toHaveLength(1);
});

test("a separate billing address is validated and kept (CHK-08)", async ({
  page,
}) => {
  await openCheckout(page);
  await fillAddress(page, { ...DHAKA, email: uniqueEmail() });
  await expect(page.getByLabel("Billing address is the same")).toBeChecked();
  await page.getByText("Billing address is the same").click();
  await toDelivery(page);
  await expect(page.getByText("Full name is required")).toBeVisible();

  await fillAddress(page, { ...SYLHET, fullName: "Billing Person" }, "billing");
  await toDelivery(page);
  await chooseDelivery(page, /Inside Dhaka Standard/);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByText(DHAKA.address1)).toHaveCount(1);
  await expect(page.getByText(SYLHET.address1)).toHaveCount(1);

  await placeOrderButton(page).click();
  await expectConfirmation(page);
  await expect(page.getByText("Billing Person")).toBeVisible();
  await expect(page.getByText(/Sylhet, Sylhet, 3100/)).toBeVisible();
});

test("later steps stay locked and an earlier step reopens with its values (CHK-14, 21)", async ({
  page,
}) => {
  await openCheckout(page);
  for (const title of [
    "Delivery Method",
    "Payment Method",
    "Review & Place Order",
  ]) {
    await expect(step(page, title)).toBeDisabled();
  }
  await fillAddress(page, { ...DHAKA, email: uniqueEmail() });
  await toDelivery(page);
  await expect(page.getByRole("radio").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue to payment" }),
  ).toBeDisabled();
  await expect(step(page, "Payment Method")).toBeDisabled();
  await expect(step(page, "Review & Place Order")).toBeDisabled();

  await step(page, "Shipping Address").click();
  await expect(page.getByLabel("Full Name")).toHaveValue(DHAKA.fullName);
  await expect(page.getByLabel("Phone Number")).toHaveValue(DHAKA.phone);
  await expect(page.getByLabel("Address Line 1")).toHaveValue(DHAKA.address1);
  await expect(page.getByLabel("City")).toHaveValue(DHAKA.city);
  await expect(page.getByLabel("District")).toHaveValue("BD-13");
  await expect(page.getByLabel("Postcode")).toHaveValue(DHAKA.postcode);
});

test("express replaces the standard charge, it doesn't add to it (CHK-12, 13)", async ({
  page,
}) => {
  await openCheckout(page);
  await fillAddress(page, { ...DHAKA, email: uniqueEmail() });
  await toDelivery(page);

  // Dhaka gets two options with a price and a delivery time each.
  const options = page.getByRole("radio");
  await expect(options).toHaveCount(2);
  await expect(
    page.getByLabel(/Inside Dhaka Standard.*BDT\s80\.00/),
  ).toBeVisible();
  await expect(page.getByLabel(/Express.*BDT\s180\.00/)).toBeVisible();
  await expect(page.getByText(/24.48 hours/i)).toBeVisible();
  await expect(amount(page, "Delivery")).toHaveText("Choose a delivery method");

  for (const [name, delivery, total] of [
    [/Inside Dhaka Standard/, "BDT 80.00", "BDT 1,030.00"],
    [/Express/, "BDT 180.00", "BDT 1,130.00"],
    [/Inside Dhaka Standard/, "BDT 80.00", "BDT 1,030.00"],
  ] as const) {
    await chooseDelivery(page, name);
    await expect(amount(page, "Delivery")).toHaveText(delivery);
    await expect(amount(page, "Total")).toHaveText(total);
  }
});

test("moving from Dhaka to another district asks for delivery again (CHK-22)", async ({
  page,
}) => {
  const email = uniqueEmail();
  await openReview(page, email);
  await step(page, "Shipping Address").click();
  await fillAddress(page, SYLHET);
  await toDelivery(page);

  await expect(step(page, "Delivery Method")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.getByRole("radio")).toHaveCount(1);
  await expect(
    page.getByLabel(/Outside Dhaka.*BDT\s130\.00/),
  ).not.toBeChecked();
  await expect(step(page, "Review & Place Order")).toBeDisabled();
  await expect(placeOrderButton(page)).toHaveCount(0);

  await chooseDelivery(page, /Outside Dhaka/);
  await expect(amount(page, "Delivery")).toHaveText("BDT 130.00");
  await expect(amount(page, "Total")).toHaveText("BDT 1,080.00");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  // The payment choice may be kept or asked again.
  const review = page.getByRole("button", { name: "Review order" });
  await expect(review.or(placeOrderButton(page))).toBeVisible();
  if (await review.isVisible()) await review.click();
  await placeOrderButton(page).click();
  await expectConfirmation(page);
  await expect(amount(page, "Total")).toHaveText("BDT 1,080.00");
  expect(findOrders(email)).toHaveLength(1);
});

test("a reload keeps address, delivery and payment (CHK-23) @phone", async ({
  page,
}) => {
  await openCheckout(page);
  await fillAddress(page, { ...DHAKA, email: uniqueEmail() });
  await toDelivery(page);
  await chooseDelivery(page, /Express/);
  await page.reload();
  await expect(step(page, "Payment Method")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(amount(page, "Delivery")).toHaveText("BDT 180.00");
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(placeOrderButton(page)).toBeVisible();
  await page.reload();
  await expect(placeOrderButton(page)).toContainText("BDT 1,130.00");
  await expect(page.getByText(DHAKA.address1)).toHaveCount(2);
});

test("removing the cart's last item in another tab doesn't allow an order (CHK-03, 27)", async ({
  page,
}) => {
  const email = uniqueEmail();
  await openReview(page, email);
  const cartTab = await page.context().newPage();
  await cartTab.goto("/bd/cart");
  await cartTab.getByRole("button", { name: "Remove" }).click();
  await expect(
    cartTab.getByRole("heading", { name: "Your cart is empty" }),
  ).toBeVisible();

  await placeOrderButton(page).click();
  await expect(
    page
      .getByRole("heading", { name: "Your cart is empty" })
      .or(page.getByRole("alert").filter({ hasText: /\w/ })),
  ).toBeVisible();
  expect(findOrders(email)).toHaveLength(0);
});

test.describe("session expires during checkout (CHK-29)", () => {
  const openExpired = async (page: Page) => {
    const customer = await createCustomer();
    const cartId = await createCart({ token: customer.token, quantity: 2 });
    await prepareCart(cartId, {
      email: customer.email,
      token: customer.token,
      delivery: "Standard",
    });
    await signIn(page, customer.token);
    await setCart(page, cartId);
    await page.goto("/bd/checkout");
    await page.getByRole("button", { name: "Review order" }).click();
    await expect(placeOrderButton(page)).toBeVisible();
    await signIn(page, "expired.token.value");
    return customer;
  };
  const notice = (page: Page) =>
    page.getByText(/Your session has expired\. Your/);

  test("placing the order offers a choice, and a guest can finish", async ({
    page,
  }) => {
    const customer = await openExpired(page);
    await placeOrderButton(page).click();
    await expect(notice(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    expect(findOrders(customer.email)).toHaveLength(0);

    await page.getByRole("button", { name: "Continue as guest" }).click();
    await expect(notice(page)).toBeHidden();
    await expect(page.getByText("2 Items", { exact: true })).toBeVisible();
    const guestEmail = uniqueEmail();
    await completeCheckout(
      page,
      { ...DHAKA, email: guestEmail },
      /Inside Dhaka Standard/,
    );
    await placeOrderButton(page).click();
    await expectConfirmation(page);
    await expect(amount(page, "Total")).toHaveText("BDT 1,980.00");
    expect(findOrders(guestEmail)).toHaveLength(1);
    expect(await getCookie(page, "_medusa_jwt")).toBeFalsy();
  });

  test("signing in again returns to the same checkout", async ({ page }) => {
    const customer = await openExpired(page);
    await page.reload();
    await expect(notice(page)).toBeVisible();
    await page.getByRole("link", { name: "Sign in" }).click();
    await logIn(page, customer.email, customer.password);
    await page.waitForURL("/bd/checkout");
    await expect(page.getByText("2 Items", { exact: true })).toBeVisible();
    await placeOrderButton(page).click();
    await expectConfirmation(page);
    await expect(cartButton(page)).toHaveText("");
    expect(findOrders(customer.email)).toHaveLength(1);
  });
});

test("an invalid promo code is refused with a clear message (BRD 5.4)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.goto("/bd/cart");
  await page.getByPlaceholder("Enter promo code").fill("NOTACODE");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(
    page.getByText(
      /(code|promotion).*(invalid|not valid|not found|doesn't|expired)|invalid/i,
    ),
  ).toBeVisible();
});

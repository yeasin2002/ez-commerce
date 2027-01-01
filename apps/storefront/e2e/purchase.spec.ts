import {
  addToCart,
  amount,
  api,
  cartButton,
  chooseDelivery,
  completeCheckout,
  createCart,
  createCustomer,
  createOrder,
  DHAKA,
  expectConfirmation,
  fillAddress,
  findOrders,
  openProduct,
  placeOrderButton,
  prepareCart,
  saveAddress,
  signIn,
  step,
  SYLHET,
  uniqueEmail,
  setCart,
  expect,
  test,
} from "./helpers";

test("guest buys a jersey with Cash on Delivery (CHK-01, 02, 12, 18, 20, 24, 28, 30-33) @phone", async ({
  page,
}) => {
  const email = uniqueEmail();

  await openProduct(page);
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Player Issue" }).click();
  await expect(page.getByText("BDT 1,350.00").first()).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await addToCart(page);
  await expect(cartButton(page)).toHaveText("2");

  await cartButton(page).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Variant: M / Player Issue")).toBeVisible();
  await expect(amount(page, "Subtotal")).toHaveText("BDT 2,700.00");
  await drawer.getByRole("link", { name: "View Cart" }).click();

  await page.waitForURL("/bd/cart");
  await expect(amount(page, /^Subtotal \(/)).toHaveText("BDT 2,700.00");
  await expect(amount(page, "Shipping")).toHaveText("Calculated at checkout");
  await page.getByRole("link", { name: "Proceed to Checkout" }).click();

  await expect(page.getByText("2 Items", { exact: true })).toBeVisible();
  await expect(amount(page, "Subtotal")).toHaveText("BDT 2,700.00");
  await completeCheckout(page, { ...DHAKA, email }, /Inside Dhaka Standard/);

  await expect(page.getByText("Cash on Delivery").first()).toBeVisible();
  await expect(page.getByText("pp_system_default")).toHaveCount(0);
  await expect(page.getByText(/stripe/i)).toHaveCount(0);
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText(DHAKA.address1)).toHaveCount(2);
  await expect(amount(page, "Delivery")).toHaveText("BDT 80.00");
  await expect(amount(page, "Total")).toHaveText("BDT 2,780.00");
  await expect(placeOrderButton(page)).toContainText("BDT 2,780.00");
  await placeOrderButton(page).click();

  const orderId = await expectConfirmation(page);
  const checkConfirmation = async () => {
    const [order] = findOrders(email);
    expect(order.id).toBe(orderId);
    await expect(page.getByText(`#${order.display_id}`)).toBeVisible();
    await expect(page.getByText("M / Player Issue")).toBeVisible();
    await expect(amount(page, "Subtotal")).toHaveText("BDT 2,700.00");
    await expect(amount(page, "Delivery")).toHaveText("BDT 80.00");
    await expect(amount(page, "Total")).toHaveText("BDT 2,780.00");
    await expect(page.getByText("Billing address")).toBeVisible();
    await expect(page.getByText(/Inside Dhaka Standard/)).toBeVisible();
    await expect(
      page.getByText("Amount due on delivery: BDT 2,780.00"),
    ).toBeVisible();
    await expect(page.getByText(/keep this number/)).toBeVisible();
    await expect(
      page.getByText(/\bpaid\b|email (was|has been) sent/i),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Continue shopping" }),
    ).toBeVisible();
  };
  await checkConfirmation();
  await page.reload();
  await checkConfirmation();
  expect(findOrders(email)).toHaveLength(1);

  // The cart is empty everywhere and can't be ordered again.
  await page.getByRole("link", { name: "Continue shopping" }).click();
  await page.waitForURL("/bd/shop");
  await expect(cartButton(page)).toHaveText("");
  await cartButton(page).click();
  await expect(page.getByText("Your cart is currently empty!")).toBeVisible();
  await page.goto("/bd/cart");
  await expect(
    page.getByRole("heading", { name: "Your cart is empty" }),
  ).toBeVisible();
  await page.goto("/bd/checkout");
  await expect(
    page.getByRole("heading", { name: "Your cart is empty" }),
  ).toBeVisible();
  await expect(placeOrderButton(page)).toHaveCount(0);
});

test("the badge and drawer are empty right after ordering, without a reload (CHK-28)", async ({
  page,
}) => {
  await openProduct(page);
  await addToCart(page);
  await expect(cartButton(page)).toHaveText("1");
  await cartButton(page).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Checkout" })
    .click();
  await completeCheckout(
    page,
    { ...DHAKA, email: uniqueEmail() },
    /Inside Dhaka Standard/,
  );
  await placeOrderButton(page).click();
  await expectConfirmation(page);
  await expect(cartButton(page)).toHaveText("");
});

test("double-clicking Place Order creates one order (CHK-25) @phone", async ({
  page,
}) => {
  const email = uniqueEmail();
  await setCart(page, await createCart());
  await page.goto("/bd/checkout");
  await completeCheckout(page, { ...DHAKA, email }, /Inside Dhaka Standard/);
  await placeOrderButton(page).dblclick();
  await expectConfirmation(page);
  expect(findOrders(email)).toHaveLength(1);
});

test("placing the same cart from two tabs creates one order (CHK-25)", async ({
  page,
}) => {
  const email = uniqueEmail();
  await setCart(page, await createCart());
  await page.goto("/bd/checkout");
  await completeCheckout(page, { ...DHAKA, email }, /Inside Dhaka Standard/);

  const secondTab = await page.context().newPage();
  await secondTab.goto("/bd/checkout");
  await expect(placeOrderButton(secondTab)).toBeVisible();
  await Promise.all([
    placeOrderButton(page).click(),
    placeOrderButton(secondTab).click(),
  ]);
  await expect(
    page.getByRole("heading", { name: "Thank you for your order" }),
  ).toBeVisible();
  // The second tab ends on the same order or explains itself. It never crashes.
  await expect(
    secondTab.getByRole("heading", { name: "Thank you for your order" }).or(
      // Next.js has its own alert outside of main.
      secondTab.getByRole("main").getByRole("alert").filter({ hasText: /\w/ }),
    ),
  ).toBeVisible();
  expect(findOrders(email)).toHaveLength(1);
});

test("a dropped connection keeps checkout open and the retry gives one order (CHK-27)", async ({
  page,
}) => {
  const email = uniqueEmail();
  const cartId = await createCart();
  await setCart(page, cartId);
  await page.goto("/bd/checkout");
  await completeCheckout(page, { ...DHAKA, email }, /Inside Dhaka Standard/);

  // The order reaches the server, but the answer never reaches the browser.
  await page.route("**/bd/checkout", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch({ maxRedirects: 0 });
    // `fetch` stores the cookies of the lost answer, a browser wouldn't.
    await setCart(page, cartId);
    await route.abort();
  });
  await placeOrderButton(page).click();
  await expect(
    page.getByText("We lost the connection while placing your order"),
  ).toBeVisible();
  await page.unroute("**/bd/checkout");
  await placeOrderButton(page).click();
  await expectConfirmation(page);
  expect(findOrders(email)).toHaveLength(1);
});

test.describe("signed in", () => {
  test("buys with the saved default address and sees the order in the account (CHK-10, ACC-08, 09) @phone", async ({
    page,
  }) => {
    const customer = await createCustomer();
    await saveAddress(customer, {
      first_name: "Default",
      last_name: "Person",
      is_default_shipping: true,
    });
    await saveAddress(customer, {
      first_name: "Other",
      last_name: "Person",
      province: "BD-60",
      city: "Sylhet",
    });
    await signIn(page, customer.token);
    await setCart(page, await createCart({ token: customer.token }));

    await page.goto("/bd/checkout");
    await expect(
      page.getByRole("button", { name: /Default Person/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Email Address")).toHaveValue(customer.email);
    await expect(page.getByLabel("Full Name")).toHaveValue("Default Person");
    await expect(page.getByLabel("District")).toHaveValue("BD-13");

    // Another saved address and a new one can be used as well.
    await page.getByRole("button", { name: /Other Person/ }).click();
    await expect(page.getByLabel("District")).toHaveValue("BD-60");
    await page.getByRole("button", { name: "Use another address" }).click();
    await expect(page.getByLabel("Full Name")).toHaveValue("");
    await page.getByRole("button", { name: /Default Person/ }).click();

    await page.getByRole("button", { name: "Continue to delivery" }).click();
    await chooseDelivery(page, /Inside Dhaka Standard/);
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("button", { name: "Review order" }).click();
    await placeOrderButton(page).click();
    const orderId = await expectConfirmation(page);
    await expect(page.getByText(DHAKA.address1)).toHaveCount(2);

    const [order] = findOrders(customer.email);
    await page.goto("/bd/account/orders");
    await expect(page.getByText(`#${order.display_id}`)).toBeVisible();
    await expect(page.getByText("Due on delivery")).toBeVisible();
    await expect(page.getByText("Processing")).toBeVisible();
    await expect(page.getByText("BDT 1,030.00")).toBeVisible();
    await page.getByRole("link", { name: "View", exact: true }).click();
    await page.waitForURL(`/bd/account/orders/details/${orderId}`);
    await expect(
      page.getByRole("heading", { name: `Order #${order.display_id}` }),
    ).toBeVisible();
    await expect(page.getByText("S / Fan Version")).toBeVisible();
    await expect(amount(page, "Subtotal")).toHaveText("BDT 950.00");
    await expect(amount(page, "Delivery")).toHaveText("BDT 80.00");
    await expect(page.getByText("BDT 1,030.00")).toBeVisible();
    await expect(page.getByText(DHAKA.address1)).toHaveCount(2);
    await expect(page.getByText("Cash on Delivery")).toBeVisible();
    await expect(
      page.getByText("Tracking number: not available yet."),
    ).toBeVisible();
  });

  test("'Save as default address' reaches the address book (CHK-11)", async ({
    page,
  }) => {
    const customer = await createCustomer();
    await signIn(page, customer.token);
    await setCart(page, await createCart({ token: customer.token }));
    await page.goto("/bd/checkout");
    await fillAddress(page, SYLHET);
    await page.getByText("Save as default address").click();
    await page.getByRole("button", { name: "Continue to delivery" }).click();
    await expect(page.getByRole("radio").first()).toBeVisible();

    await page.goto("/bd/account/addresses");
    await expect(page.getByText(SYLHET.address1)).toBeVisible();
    await expect(page.getByText("Default Shipping")).toBeVisible();
  });

  test("another customer and a guest get 'Order not found' (CHK-34, 35, ACC-12)", async ({
    page,
  }) => {
    const [owner, other] = await Promise.all([
      createCustomer(),
      createCustomer(),
    ]);
    const order = await createOrder(owner.email, { token: owner.token });
    const notFound = page.getByRole("heading", { name: "Order not found" });
    const expectNoData = async () => {
      await expect(notFound).toBeVisible();
      const html = await page.content();
      expect(html).not.toContain(DHAKA.address1);
      expect(html).not.toContain(DHAKA.phone);
      expect(html).not.toContain(owner.email);
    };

    await page.goto(`/bd/order/${order.id}/confirmed`);
    await expectNoData();
    await page.goto("/bd/order/order_doesnotexist/confirmed");
    await expect(notFound).toBeVisible();

    await signIn(page, other.token);
    await page.goto(`/bd/order/${order.id}/confirmed`);
    await expectNoData();
    await page.goto(`/bd/account/orders/details/${order.id}`);
    await expectNoData();
    await page.goto("/bd/account/orders/details/order_doesnotexist");
    await expect(notFound).toBeVisible();

    await signIn(page, owner.token);
    await page.goto(`/bd/order/${order.id}/confirmed`);
    await expect(page.getByText(`#${order.display_id}`)).toBeVisible();
  });
});

test("a guest order opened by its link hides street and phone (CHK-33)", async ({
  page,
}) => {
  const order = await createOrder(uniqueEmail());
  await page.goto(`/bd/order/${order.id}/confirmed`);
  await expect(page.getByText(`#${order.display_id}`)).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain(DHAKA.address1);
  expect(html).not.toContain(DHAKA.phone);
});

test("a completed cart can't be ordered again (CHK-03, 28)", async ({
  page,
}) => {
  const email = uniqueEmail();
  const cartId = await createCart();
  await prepareCart(cartId, { email, delivery: "Standard" });
  const { payment_collection } = await api("/store/payment-collections", {
    body: { cart_id: cartId },
  });
  await api(
    `/store/payment-collections/${payment_collection.id}/payment-sessions`,
    { body: { provider_id: "pp_system_default" } },
  );
  await api(`/store/carts/${cartId}/complete`, { body: {} });

  await setCart(page, cartId);
  await page.goto("/bd/checkout");
  await expect(
    page.getByRole("heading", { name: "Order already placed" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View your order" }).click();
  await expectConfirmation(page);
  expect(findOrders(email)).toHaveLength(1);
});

test("checkout without a cart shows the empty state (CHK-03)", async ({
  page,
}) => {
  await page.goto("/bd/checkout");
  await expect(
    page.getByRole("heading", { name: "Your cart is empty" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Continue shopping" }).click();
  await page.waitForURL("/bd/shop");
  await expect(step(page, "Shipping Address")).toHaveCount(0);
});

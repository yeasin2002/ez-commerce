import type { Page } from "@playwright/test";
import {
  api,
  createCustomer,
  createOrder,
  DHAKA,
  expect,
  findOrders,
  signIn,
  test,
  uniqueEmail,
} from "./helpers";

const track = async (page: Page, orderNumber: string, contact: string) => {
  await page.getByLabel("Order number").fill(orderNumber);
  await page.getByLabel("Email address or phone number").fill(contact);
  await page.getByRole("button", { name: "Track order", exact: true }).click();
};

const openOrder = async (page: Page, id: string) => {
  await page.goto(`/bd/account/orders/details/${id}`);
  await expect(
    page.getByRole("heading", { name: "Cancel or Return" }),
  ).toBeVisible();
};

test.describe("track order", () => {
  test("a guest finds an order by email or phone, without personal details @phone", async ({
    page,
  }) => {
    const email = uniqueEmail();
    const order = await createOrder(email);
    const heading = page.getByRole("heading", {
      name: `Order #${order.display_id}`,
    });

    await page.goto("/bd");
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Track Order" })
      .click();
    await page.waitForURL("/bd/track-order");
    await track(page, `#${order.display_id}`, email.toUpperCase());
    await expect(heading).toBeFocused();
    await expect(page.getByText("Order Placed")).toBeVisible();
    await expect(page.getByText("S / Fan Version")).toBeVisible();
    await expect(page.getByText("BDT 1,030.00")).toBeVisible();
    await expect(page.getByText(/Inside Dhaka Standard/)).toBeVisible();
    const html = await page.content();
    for (const secret of [DHAKA.address1, DHAKA.phone, email, order.id]) {
      expect(html).not.toContain(secret);
    }

    await page.getByRole("button", { name: "Track another order" }).click();
    await track(page, String(order.display_id), "+880 1711-000111");
    await expect(heading).toBeVisible();
    expect(page.url()).not.toContain("?");
  });

  test("wrong details and an unknown order get the same answer", async ({
    page,
  }) => {
    const order = await createOrder(uniqueEmail());
    const answer = page.getByText(
      "We couldn't find an order with these details.",
    );
    await page.goto("/bd/track-order");
    await track(page, String(order.display_id), uniqueEmail());
    await expect(answer).toBeVisible();

    await page.reload();
    await track(page, "999999999", uniqueEmail());
    await expect(answer).toBeVisible();
  });

  test("invalid input is explained", async ({ page }) => {
    await page.goto("/bd/track-order");
    await track(page, "abc", "");
    await expect(page.getByText(/^Enter your order number, for/)).toBeVisible();
    await expect(
      page.getByText(
        "Enter the email address or phone number you ordered with",
        {
          exact: true,
        },
      ),
    ).toBeVisible();
  });
});

test.describe("cancel an order", () => {
  test("asks first, then cancels @phone", async ({ page }) => {
    const customer = await createCustomer();
    const { id } = await createOrder(customer.email, { token: customer.token });
    await signIn(page, customer.token);
    await openOrder(page, id);
    await expect(
      page.getByText("You can return items within 30 days of delivery."),
    ).toBeVisible();

    const open = page.getByRole("button", { name: "Cancel order" });
    const dialog = page.getByRole("alertdialog");
    await open.click();
    await dialog.getByRole("button", { name: "Keep order" }).click();
    await expect(dialog).toBeHidden();
    expect(findOrders(customer.email)).toMatchObject([{ status: "pending" }]);

    await open.click();
    await dialog.getByLabel("Reason (optional)").fill("Ordered twice");
    await dialog.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(
      page.getByText("Your order has been cancelled."),
    ).toBeVisible();
    await expect(open).toHaveCount(0);
    expect(findOrders(customer.email)).toMatchObject([{ status: "canceled" }]);

    await page.reload();
    await expect(page.getByText("This order is cancelled.")).toBeVisible();
    await expect(open).toHaveCount(0);
  });

  test("an expired session is explained and cancels nothing", async ({
    page,
  }) => {
    const customer = await createCustomer();
    const { id } = await createOrder(customer.email, { token: customer.token });
    await signIn(page, customer.token);
    await openOrder(page, id);
    await signIn(page, "not.a.token");
    await page.getByRole("button", { name: "Cancel order" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(
      dialog.getByText("Your session has expired. Please sign in again."),
    ).toBeVisible();
    expect(findOrders(customer.email)).toMatchObject([{ status: "pending" }]);
  });
});

// Packing and delivering need an admin. Set both variables to a test admin to run these.
test.describe("after packing", () => {
  const { E2E_ADMIN_EMAIL: email, E2E_ADMIN_PASSWORD: password } = process.env;
  test.skip(!email || !password, "Needs E2E_ADMIN_EMAIL and _PASSWORD");

  test("a packed order can't be cancelled, a delivered one can be returned once @phone", async ({
    page,
  }) => {
    const { token } = await api<{ token: string }>("/auth/user/emailpass", {
      body: { email, password },
    });
    const customer = await createCustomer();
    const { id } = await createOrder(customer.email, {
      token: customer.token,
      quantity: 2,
    });
    const route = `/admin/orders/${id}`;
    const { order } = await api(route, { token });
    const items = [{ id: order.items[0].id, quantity: 2 }];
    const packed = await api(`${route}/fulfillments?fields=fulfillments.id`, {
      token,
      body: { items },
    });
    await signIn(page, customer.token);
    await openOrder(page, id);
    await expect(page.getByText(/already packed/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Cancel order" }),
    ).toHaveCount(0);

    const fulfillment = `${route}/fulfillments/${packed.order.fulfillments[0].id}`;
    await api(`${fulfillment}/shipments`, { token, body: { items } });
    await api(`${fulfillment}/mark-as-delivered`, { token, body: {} });
    await page.reload();

    await page.getByRole("button", { name: "Return items" }).click();
    const dialog = page.getByRole("alertdialog");
    const send = dialog.getByRole("button", { name: "Request return" });
    await send.click();
    await expect(
      dialog.getByText("Choose at least one item to return"),
    ).toBeVisible();
    await expect(dialog.getByText("Please choose a reason")).toBeVisible();

    await dialog.getByRole("combobox").first().selectOption("2");
    await dialog.getByLabel("Reason").selectOption("Damaged or faulty");
    await send.click();
    await expect(
      page.getByText("We received your return request."),
    ).toBeVisible();
    const returns = page.getByRole("list", { name: "Your returns" });
    await expect(returns.getByText("Return requested")).toBeVisible();
    await expect(returns.getByText(/^2 × .*Damaged or faulty/)).toBeVisible();
    await expect(
      page.getByText("Every delivered item is already part of a return."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Return items" }),
    ).toHaveCount(0);
  });
});

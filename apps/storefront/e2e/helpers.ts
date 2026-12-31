import { execFileSync } from "node:child_process";
import path from "node:path";
import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";

export { expect };

/** Every control on the page reacts to input. */
const waitForHydration = (page: Page) =>
  page.waitForFunction(() =>
    [...document.querySelectorAll("button, input, select, form")].every(
      (element) =>
        Object.keys(element).some((key) => key.startsWith("__reactProps")),
    ),
  );

export const test = base.extend({
  // Like a person, waits until a page is ready before using it.
  page: async ({ page }, runTest) => {
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);
    page.goto = async (...args) => {
      const response = await goto(...args);
      await waitForHydration(page);
      return response;
    };
    page.reload = async (...args) => {
      const response = await reload(...args);
      await waitForHydration(page);
      return response;
    };
    await runTest(page);
    // A mocked request may still be running when the test ends.
    await page.unrouteAll({ behavior: "ignoreErrors" });
  },
});

process.loadEnvFile(path.join(__dirname, "../.env"));

export const STOREFRONT = "http://localhost:8000";
export const BACKEND = "http://localhost:9000";
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY!;

// ---------------------------------------------------------------- Test data

// Never repeats a timestamp, so every email is unique per worker.
let lastTimestamp = 0;
export const uniqueEmail = () => {
  lastTimestamp = Math.max(lastTimestamp + 1, Date.now());
  return `qa+e2e-${lastTimestamp}-${test.info().workerIndex}@example.com`;
};

export const PASSWORD = "Password1";

export const DHAKA = {
  fullName: "Rahim Uddin",
  phone: "01711000111",
  address1: "House 12, Road 5, Dhanmondi",
  city: "Dhaka",
  district: "Dhaka",
  postcode: "1205",
};

export const SYLHET = {
  ...DHAKA,
  address1: "14 Zindabazar Road",
  city: "Sylhet",
  district: "Sylhet",
  postcode: "3100",
};

const API_DHAKA = {
  first_name: "Rahim",
  last_name: "Uddin",
  phone: DHAKA.phone,
  address_1: DHAKA.address1,
  city: DHAKA.city,
  province: "BD-13",
  postal_code: DHAKA.postcode,
  country_code: "bd",
};

// -------------------------------------------------- Setup through the backend

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(
  route: string,
  options: { token?: string; body?: unknown; method?: string } = {},
): Promise<T> {
  const response = await fetch(`${BACKEND}${route}`, {
    method: options.method ?? (options.body === undefined ? "GET" : "POST"),
    headers: {
      "content-type": "application/json",
      "x-publishable-api-key": PUBLISHABLE_KEY,
      ...(options.token && { authorization: `Bearer ${options.token}` }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (!response.ok) {
    throw new Error(
      `Setup ${route}: ${response.status} ${await response.text()}`,
    );
  }
  return response.json() as Promise<T>;
}

export const logInApi = async (email: string, password: string) =>
  (
    await api<{ token: string }>("/auth/customer/emailpass", {
      body: { email, password },
    })
  ).token;

export type Customer = { email: string; password: string; token: string };

export async function createCustomer(): Promise<Customer> {
  const email = uniqueEmail();
  const credentials = { email, password: PASSWORD };
  const { token } = await api<{ token: string }>(
    "/auth/customer/emailpass/register",
    { body: credentials },
  );
  await api("/store/customers", {
    token,
    body: {
      email,
      first_name: "Karim",
      last_name: "Hossain",
      phone: "01811000222",
    },
  });
  return { ...credentials, token: await logInApi(email, PASSWORD) };
}

export const saveAddress = (customer: Customer, body: object = {}) =>
  api("/store/customers/me/addresses", {
    token: customer.token,
    body: { ...API_DHAKA, ...body },
  });

export async function getVariant(
  handle: string,
  title = "S / Fan Version",
): Promise<{ id: string; title: string; inventory_quantity: number }> {
  const { products } = await api(
    `/store/products?handle=${handle}&fields=variants.id,variants.title,variants.manage_inventory,variants.inventory_quantity`,
  );
  return products[0].variants.find(
    (variant: { title: string }) => variant.title === title,
  );
}

type CartOptions = {
  handle?: string;
  variant?: string;
  quantity?: number;
  token?: string;
};

export const TIGERS = "bangladesh-tigers-fan-jersey-2025";

export async function createCart({
  handle = TIGERS,
  variant,
  quantity = 1,
  token,
}: CartOptions = {}): Promise<string> {
  const [{ regions }, { id: variantId }] = await Promise.all([
    api("/store/regions"),
    getVariant(handle, variant),
  ]);
  const { cart } = await api("/store/carts", {
    token,
    body: {
      region_id: regions.find(
        (region: { currency_code: string }) => region.currency_code === "bdt",
      ).id,
      items: [{ variant_id: variantId, quantity }],
    },
  });
  return cart.id;
}

/** Fills the address and, by option name, the delivery method of a cart. */
export async function prepareCart(
  cartId: string,
  {
    email,
    token,
    delivery,
  }: { email: string; token?: string; delivery?: string },
) {
  await api(`/store/carts/${cartId}`, {
    token,
    body: { email, shipping_address: API_DHAKA, billing_address: API_DHAKA },
  });
  if (!delivery) return;
  const { shipping_options } = await api(
    `/store/shipping-options?cart_id=${cartId}`,
  );
  await api(`/store/carts/${cartId}/shipping-methods`, {
    token,
    body: {
      option_id: shipping_options.find((option: { name: string }) =>
        option.name.includes(delivery),
      ).id,
    },
  });
}

/** Places an order without the browser. Returns its id and number. */
export async function createOrder(
  email: string,
  options: CartOptions = {},
): Promise<{ id: string; display_id: number }> {
  const { token } = options;
  const cartId = await createCart(options);
  await prepareCart(cartId, { email, token, delivery: "Standard" });
  const { payment_collection } = await api("/store/payment-collections", {
    token,
    body: { cart_id: cartId },
  });
  await api(
    `/store/payment-collections/${payment_collection.id}/payment-sessions`,
    { token, body: { provider_id: "pp_system_default" } },
  );
  const { order } = await api(`/store/carts/${cartId}/complete`, {
    token,
    body: {},
  });
  return order;
}

/** Orders for an email. Reads the database, "medusa-backend" unless E2E_DATABASE is set. */
export function findOrders(
  email: string,
): { id: string; display_id: number; status: string }[] {
  const sql = `select coalesce(json_agg(json_build_object('id', id, 'display_id', display_id, 'status', status)), '[]') from "order" where email = '${email.replaceAll("'", "''")}'`;
  return JSON.parse(
    execFileSync(
      "podman",
      [
        "exec",
        "ez-commerce-postgres",
        "psql",
        "-U",
        "postgres",
        "-d",
        process.env.E2E_DATABASE ?? "medusa-backend",
        "-At",
        "-c",
        sql,
      ],
      { encoding: "utf8" },
    ),
  );
}

// -------------------------------------------------------------- Browser state

const setCookie = (context: BrowserContext, name: string, value: string) =>
  context.addCookies([
    { name, value, url: STOREFRONT, httpOnly: true, sameSite: "Strict" },
  ]);

export const signIn = (page: Page, token: string) =>
  setCookie(page.context(), "_medusa_jwt", token);

export const setCart = (page: Page, cartId: string) =>
  setCookie(page.context(), "_medusa_cart_id", cartId);

export const getCookie = async (page: Page, name: string) =>
  (await page.context().cookies()).find((cookie) => cookie.name === name)
    ?.value;

// ------------------------------------------------------------- Page elements

export const header = (page: Page) => page.getByRole("banner");

/** The cart button has no accessible name, only the item count as its text. */
export const cartButton = (page: Page) =>
  header(page).getByRole("button", { name: /^Shopping cart/ });

/** The amount next to a label in a totals box. */
export const amount = (page: Page, label: string | RegExp) =>
  page
    .getByText(label, typeof label === "string" ? { exact: true } : {})
    .locator("xpath=following-sibling::span");

export const step = (page: Page, title: string): Locator =>
  page.getByRole("button", { name: title });

export async function fillAddress(
  page: Page,
  address: Partial<typeof DHAKA> & { email?: string },
  prefix: "shipping" | "billing" = "shipping",
) {
  const fields: [string, string | undefined][] = [
    ["Full Name", address.fullName],
    ["Phone Number", address.phone],
    ["Address Line 1", address.address1],
    ["City", address.city],
    ["Postcode", address.postcode],
  ];
  const nth = prefix === "shipping" ? 0 : 1;
  if (address.email !== undefined) {
    await page.getByLabel("Email Address").fill(address.email);
  }
  for (const [label, value] of fields) {
    if (value !== undefined) {
      await page.getByLabel(label, { exact: true }).nth(nth).fill(value);
    }
  }
  if (address.district !== undefined) {
    await page
      .getByLabel("District")
      .nth(nth)
      .selectOption({ label: address.district });
  }
}

/** Goes from the open address step to the review step. */
export async function completeCheckout(
  page: Page,
  address: typeof DHAKA & { email?: string },
  delivery: string | RegExp,
) {
  await fillAddress(page, address);
  await page.getByRole("button", { name: "Continue to delivery" }).click();
  await chooseDelivery(page, delivery);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(placeOrderButton(page)).toBeVisible();
}

export async function chooseDelivery(page: Page, name: string | RegExp) {
  const option = page.getByRole("radio", { name });
  // The page sets the choice only after the backend saved it.
  await option.click();
  await expect(option).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Continue to payment" }),
  ).toBeEnabled();
}

export const placeOrderButton = (page: Page) =>
  page.getByRole("button", { name: /^Place order/ });

export async function expectConfirmation(page: Page) {
  await page.waitForURL(/\/bd\/order\/order_\w+\/confirmed$/);
  await expect(
    page.getByRole("heading", { name: "Thank you for your order" }),
  ).toBeVisible();
  return page.url().match(/order_\w+/)![0];
}

export async function openProduct(page: Page, handle = TIGERS) {
  await page.goto(`/bd/shop/${handle}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

export const addToCartButton = (page: Page) =>
  page.getByRole("button", { name: "Add to Cart", exact: true });

export async function addToCart(page: Page) {
  await addToCartButton(page).click();
  await expect(
    page.getByRole("button", { name: "Added to Cart!" }),
  ).toBeVisible();
}

export async function logIn(page: Page, email: string, password: string) {
  await page.getByPlaceholder("Email address").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Log In" }).click();
}

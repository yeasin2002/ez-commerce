import type { Page } from "@playwright/test";
import {
  amount,
  api,
  BACKEND,
  cartButton,
  createCart,
  fillAddress,
  header,
  placeOrderButton,
  prepareCart,
  step,
  TIGERS,
  uniqueEmail,
  setCart,
  expect,
  test,
} from "./helpers";

const switcher = (page: Page) =>
  header(page).getByLabel("Country and currency");

const US_ADDRESS = {
  fullName: "John Smith",
  phone: "+1 202 555 0100",
  address1: "100 Main Street",
  city: "Boston",
  postcode: "02110",
};

const continueToDelivery = async (page: Page) => {
  await page.getByLabel("State / Province").fill("MA");
  await page.getByRole("button", { name: "Continue to delivery" }).click();
};

test("the default country is Bangladesh and the query is kept (QF-11)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL("/bd");
  await page.goto("/shop?sort=az");
  await expect(page).toHaveURL("/bd/shop?sort=az");
});

test("an unknown country code never crashes or loops (QF-13)", async ({
  page,
}) => {
  for (const path of ["/zz", "/zz/shop", "/xx/cart", "/bn/checkout"]) {
    const response = await page.goto(path);
    expect(response!.status(), path).toBeLessThan(500);
    await expect(page).toHaveURL(/\/bd(\/|$)/);
  }
});

test("the switcher lists backend countries and keeps page and filters (DIS-19, 20)", async ({
  page,
}) => {
  const { regions } = await api("/store/regions");
  const countries = regions.flatMap(
    (region: { countries: unknown[] }) => region.countries,
  );
  await page.goto("/bd/shop?category=club-jerseys&minPrice=1000");
  await expect(switcher(page)).toHaveValue("bd");
  await expect(switcher(page).locator("option")).toHaveCount(countries.length);
  await expect(switcher(page).locator("option:checked")).toHaveText(
    "Bangladesh (BDT)",
  );
  await expect(page.getByText("EN / USD")).toHaveCount(0);

  await switcher(page).selectOption("us");
  await page.waitForURL("/us/shop?category=club-jerseys");
  const main = page.getByRole("main");
  await expect(main.getByText(/^\$\d/).first()).toBeVisible();
  await expect(main.getByText(/BDT/)).toHaveCount(0);
  await expect(switcher(page)).toHaveValue("us");
});

test("the switcher works from the phone menu (DIS-19) @phone-only @phone", async ({
  page,
}) => {
  await page.goto(`/bd/shop/${TIGERS}`);
  await page.getByRole("button", { name: "Menu" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Country and currency")
    .selectOption("fr");
  await page.waitForURL(`/fr/shop/${TIGERS}`);
  await expect(page.getByRole("main").getByText(/^€\d/).first()).toBeVisible();
});

test("a cart with delivery moves to the new country without it (DIS-21, 23, CHK-15)", async ({
  page,
}) => {
  const cartId = await createCart({ quantity: 2 });
  await prepareCart(cartId, { email: uniqueEmail(), delivery: "Standard" });
  await setCart(page, cartId);
  await page.goto("/bd/cart");
  await expect(amount(page, "Shipping")).toHaveText("BDT 80.00");
  await expect(amount(page, /^Subtotal \(/)).toHaveText("BDT 1,900.00");

  await page.goto("/bd/shop");
  await expect(cartButton(page)).toHaveText("2");
  await switcher(page).selectOption("us");
  await page.waitForURL("/us/shop");
  await expect(cartButton(page)).toHaveText("2");
  await cartButton(page).click();
  const drawer = page.getByRole("dialog");
  await expect(amount(page, "Subtotal")).toHaveText(/^\$/);
  await expect(drawer.getByText(/BDT/)).toHaveCount(0);
  await drawer.getByRole("link", { name: "View Cart" }).click();

  await page.waitForURL("/us/cart");
  await expect(amount(page, "Shipping")).toHaveText("Calculated at checkout");
  await expect(page.getByRole("main").getByText(/BDT/)).toHaveCount(0);
  const { cart } = await api(
    `/store/carts/${cartId}?fields=currency_code,total,item_total,*shipping_methods`,
  );
  expect(cart).toMatchObject({ currency_code: "usd", shipping_methods: [] });
  expect(cart.total).toBe(cart.item_total);

  await page.getByRole("link", { name: "Proceed to Checkout" }).click();
  await expect(step(page, "Shipping Address")).toBeVisible();
  await fillAddress(page, { ...US_ADDRESS, email: uniqueEmail() });
  await continueToDelivery(page);
  await expect(
    page.getByText(/we can't deliver to this country/),
  ).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(step(page, "Payment Method")).toBeDisabled();
  await expect(step(page, "Review & Place Order")).toBeDisabled();
  await expect(placeOrderButton(page)).toHaveCount(0);
});

test("checkout only offers countries of the cart's region (CHK-15, 16)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.goto("/bd/checkout");
  await expect(
    page.getByLabel("Country / Region").locator("option"),
  ).toHaveText(["Bangladesh"]);
  // The same cart under another country explains the mismatch.
  await page.goto("/gb/checkout");
  await expect(
    page.getByText(/Your cart is for Bangladesh, so this order can only/),
  ).toBeVisible();
});

test("switching back to Bangladesh makes delivery available again (DIS-21)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.goto("/bd/shop");
  await switcher(page).selectOption("gb");
  await page.waitForURL("/gb/shop");
  await cartButton(page).click();
  await expect(amount(page, "Subtotal")).toHaveText(/^€/);
  await page.keyboard.press("Escape");
  await switcher(page).selectOption("bd");
  await page.waitForURL("/bd/shop");
  await cartButton(page).click();
  await expect(amount(page, "Subtotal")).toHaveText("BDT 950.00");
});

test("a failed switch shows a message and keeps the cart (DIS-22)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.goto("/bd/shop");
  await expect(switcher(page)).toHaveValue("bd");
  await page.route("**/bd/shop", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await switcher(page).selectOption("us");
  await expect(
    page.getByText("Couldn't switch country.").first(),
  ).toBeVisible();
  await page.unroute("**/bd/shop");
  await expect(switcher(page)).toHaveValue("bd");
  await expect(cartButton(page)).toHaveText("1");
});

for (const [country, wanted, unwanted] of [
  ["bd", /^BDT\s[\d,]+\.\d\d$/, /[$€৳]|USD|EUR/],
  ["us", /^\$[\d,]+\.\d\d$/, /[€৳]|BDT|EUR/],
  ["fr", /^€[\d,]+\.\d\d$/, /[$৳]|BDT|USD/],
] as const) {
  test(`/${country} shows one currency on every page (QF-15-17, DIS-20)`, async ({
    page,
  }) => {
    for (const path of ["", "/shop", `/shop/${TIGERS}`]) {
      await page.goto(`/${country}${path}`);
      const main = page.getByRole("main");
      await expect(main.getByText(wanted).first()).toBeVisible();
      await expect.soft(main.getByText(unwanted), path || "/").toHaveCount(0);
    }
    // Empty cart, then the drawer.
    await page.goto(`/${country}/cart`);
    await expect(amount(page, "Total")).toHaveCount(0);
    await expect(amount(page, /^Subtotal \(/)).toHaveText(wanted);
    await expect(page.getByRole("main").getByText(unwanted)).toHaveCount(0);
    await page.goto(`/${country}/shop/${TIGERS}`);
    await page
      .getByRole("button", { name: "Add to Cart", exact: true })
      .click();
    await expect(cartButton(page)).toHaveText("1");
    await cartButton(page).click();
    await expect(amount(page, "Subtotal")).toHaveText(wanted);
    await expect(page.getByRole("dialog").getByText(unwanted)).toHaveCount(0);
  });
}

test("products still load when the shop's first request fails (shop error state)", async ({
  page,
}) => {
  let broken = true;
  await page.route(`${BACKEND}/store/products?*`, (route) =>
    broken ? route.abort() : route.continue(),
  );
  await page.goto("/bd/shop");
  const retry = page.getByRole("button", { name: "Try again" });
  await expect(retry).toBeVisible({ timeout: 20_000 });
  broken = false;
  await retry.click();
  await expect(
    page.getByRole("main").getByRole("heading", { level: 4 }).first(),
  ).toBeVisible();
});

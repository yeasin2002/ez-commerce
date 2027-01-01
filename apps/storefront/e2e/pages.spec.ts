import type { Page } from "@playwright/test";
import {
  createCart,
  createCustomer,
  createOrder,
  header,
  saveAddress,
  signIn,
  TIGERS,
  uniqueEmail,
  setCart,
  expect,
  test,
} from "./helpers";

const INFO_PAGES = [
  { path: "/shipping-policy", title: "Shipping Policy" },
  { path: "/return-policy", title: "Return Policy" },
  { path: "/about", title: "About Us" },
  { path: "/terms-and-conditions", title: "Terms and Conditions" },
  { path: "/privacy-policy", title: "Privacy Policy" },
];
const INFO_PATHS = INFO_PAGES.map(({ path }) => path);
const GUEST_PAGES = [
  "",
  "/shop",
  `/shop/${TIGERS}`,
  "/cart",
  "/wishlist",
  "/contact",
  "/checkout",
  "/login",
  "/register",
  "/forgot-password",
  "/verify-email",
  ...INFO_PATHS,
];
const ACCOUNT_PAGES = [
  "/account",
  "/account/orders",
  "/account/addresses",
  "/account/profile",
  "/account/security",
];

/** Signs in with an address, an order and a cart, so every page has content. */
const signInWithData = async (page: Page) => {
  const customer = await createCustomer();
  const [order, cartId] = await Promise.all([
    createOrder(customer.email, { token: customer.token }),
    createCart({ token: customer.token, quantity: 2 }),
    saveAddress(customer, { is_default_shipping: true }),
  ]);
  await signIn(page, customer.token);
  await setCart(page, cartId);
  return [
    ...ACCOUNT_PAGES,
    `/account/orders/details/${order.id}`,
    `/order/${order.id}/confirmed`,
    "/checkout",
  ];
};

const visit = async (page: Page, path: string) => {
  await page.goto(`/bd${path}`);
  // Late requests of a page belong to its check as well.
  await page.waitForLoadState("networkidle");
};

const checkPages = async (page: Page, paths: string[]) => {
  const problems: string[] = [];
  let path = "";
  const add = (text: string) => problems.push(`${path || "/"}: ${text}`);
  const isExternal = (url: string) => !url.startsWith("http://localhost");
  page.on("pageerror", (error) => add(`uncaught ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !isExternal(message.location().url)) {
      add(`console ${message.text()} ${message.location().url}`);
    }
  });
  page.on("requestfailed", (request) => {
    // Next.js cancels prefetches when the page changes.
    if (request.failure()?.errorText === "net::ERR_ABORTED") return;
    if (!isExternal(request.url())) add(`failed ${request.url()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) add(`${response.status()} ${response.url()}`);
  });
  for (path of paths) await visit(page, path);
  expect(problems).toEqual([]);
};

test("guest pages have no console errors or failed requests", async ({
  page,
}) => {
  await checkPages(page, GUEST_PAGES);
});

test("account pages have no console errors or failed requests", async ({
  page,
}) => {
  await checkPages(page, await signInWithData(page));
});

const expectNoOverflow = async (page: Page, paths: string[]) => {
  for (const path of paths) {
    await visit(page, path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect
      .soft(overflow, `horizontal overflow on ${path || "/"}`)
      .toBeLessThanOrEqual(0);
  }
};

test("guest pages fit a 375 px screen @phone-only @phone", async ({ page }) => {
  await expectNoOverflow(page, GUEST_PAGES);
});

test("account and checkout pages fit a 375 px screen @phone-only @phone", async ({
  page,
}) => {
  await expectNoOverflow(page, await signInWithData(page));
});

test("internal links keep the country (QF-14)", async ({ page }) => {
  for (const path of [
    "",
    "/shop",
    `/shop/${TIGERS}`,
    "/cart",
    "/contact",
    "/wishlist",
  ]) {
    await page.goto(`/us${path}`);
    await page.waitForLoadState("networkidle");
    const links = await page
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
    expect
      .soft(
        links.filter((href) => !/^\/us(\/|$|\?|#)/.test(href)),
        `links on /us${path}`,
      )
      .toEqual([]);
  }
});

test("links of the header, footer and homepage open real pages", async ({
  page,
  request,
}) => {
  await page.goto("/bd");
  await page.waitForLoadState("networkidle");
  const links = new Set(
    await page
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")!)),
  );
  const broken: string[] = [];
  for (const href of links) {
    const status = (await request.get(href)).status();
    if (status >= 400) broken.push(`${status} ${href}`);
  }
  expect(broken).toEqual([]);
});

for (const { path, title } of INFO_PAGES) {
  test(`the footer opens the page ${title}`, async ({ page }) => {
    await page.goto("/us/contact");
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: title })
      .click();
    await expect(page).toHaveURL(`/us${path}`);
    await expect(page).toHaveTitle(new RegExp(title));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText([title]);
    const links = await page
      .getByRole("main")
      .getByRole("link")
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
    expect(links.filter((href) => !/^\/us(\/|$)/.test(href))).toEqual([]);
  });
}

test("the contact form links to the privacy policy and keeps its text", async ({
  page,
}) => {
  await page.goto("/bd/contact");
  await page.getByLabel("Your Message").fill("Where is my order?");
  const popup = page.waitForEvent("popup");
  await page
    .getByRole("main")
    .getByRole("link", { name: "Privacy Policy" })
    .click();
  const policy = await popup;
  await expect(policy).toHaveURL("/bd/privacy-policy");
  await expect(policy.getByRole("heading", { level: 1 })).toHaveText(
    "Privacy Policy",
  );
  await expect(page.getByLabel("Your Message")).toHaveValue(
    "Where is my order?",
  );
});

test("registration links to the terms and the privacy policy", async ({
  page,
}) => {
  await page.goto("/bd/register");
  await expect(
    page.getByRole("link", { name: "Terms and Conditions" }),
  ).toHaveAttribute("href", "/bd/terms-and-conditions");
  await expect(
    page.getByRole("link", { name: "Privacy Policy" }),
  ).toHaveAttribute("href", "/bd/privacy-policy");
});

test("no page promises free shipping or wrong delivery times (QF-18, 20)", async ({
  page,
}) => {
  await setCart(page, await createCart({ quantity: 3 }));
  for (const path of [
    "",
    "/shop",
    `/shop/${TIGERS}`,
    "/cart",
    "/checkout",
    "/contact",
    ...INFO_PATHS,
  ]) {
    await visit(page, path);
    const text = await page.locator("body").innerText();
    expect.soft(text, path).not.toMatch(/free\s+(\w+\s+)?(shipping|delivery)/i);
    expect
      .soft(text, path)
      .not.toMatch(/7\s*[-–]\s*21 days|4\s*[-–]\s*7 (business )?days/i);
    expect.soft(text, path).not.toMatch(/powered by stripe|visa|mastercard/i);
  }
});

test("no mock person is prefilled in checkout (CHK-02, 19)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.goto("/bd/checkout");
  await expect(page.getByLabel("Full Name")).toHaveValue("");
  await expect(page.getByLabel("Email Address")).toHaveValue("");
  await expect(page.getByText(/Rifat/)).toHaveCount(0);
  await expect(page.getByText("Save as default address")).toHaveCount(0);
});

test("unknown pages and products say so", async ({ page }) => {
  for (const path of ["/bd/otp", "/bd/verify-phone", "/bd/does-not-exist"]) {
    const response = await page.goto(path);
    expect(response!.status()).toBe(404);
  }
  await page.goto("/bd/shop/no-such-product");
  await expect(
    page.getByRole("heading", { name: "Product Not Found" }),
  ).toBeVisible({ timeout: 20_000 });
});

test("icon buttons in the header and cart have names (BRD 5.9)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.goto("/bd/shop");
  await expect(header(page).getByLabel("Country and currency")).toBeVisible();
  const unnamed = header(page)
    .getByRole("button", { name: /^\d*$/ })
    .filter({ visible: true });
  await expect.soft(unnamed, "header").toHaveCount(0);
  await page.goto("/bd/cart");
  await expect(page.getByText("Variant: S / Fan Version")).toBeVisible();
  await expect
    .soft(page.getByRole("button", { name: /^$/ }), "cart page")
    .toHaveCount(0);
});

test("a guest order's confirmation page has no errors", async ({ page }) => {
  const order = await createOrder(uniqueEmail());
  await checkPages(page, [`/order/${order.id}/confirmed`]);
});

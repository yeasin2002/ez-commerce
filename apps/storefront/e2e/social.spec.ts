import type { Page } from "@playwright/test";
import { getProductJsonLd } from "../src/lib/util/json-ld";
import {
  api,
  createCustomer,
  createOrder,
  expect,
  logIn,
  openProduct,
  signIn,
  test,
  TIGERS,
  type Customer,
} from "./helpers";

const WISHLIST = "/store/customers/me/wishlist";

const getProducts = async (count: number) =>
  (await api(`/store/products?fields=id,title,handle&order=id&limit=${count}`))
    .products as { id: string; title: string; handle: string }[];

const reviews = (page: Page) => page.getByRole("region", { name: "Reviews" });
const heart = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("button", { name: /(Add to|Remove from) wishlist/ })
    .first();
const cardNames = (page: Page) =>
  page.getByRole("main").getByRole("heading", { level: 4 });
const browserList = (page: Page) =>
  page.evaluate(() => localStorage.getItem("wishlist") ?? "[]");
const accountList = async ({ token }: Customer): Promise<string[]> =>
  (await api(WISHLIST, { token })).product_ids;

/** The changes and lists of a signed-in customer are server actions. */
const failServerActions = (page: Page) =>
  page.route("**/*", (route) =>
    route.request().headers()["next-action"] ? route.abort() : route.fallback(),
  );

const logOut = async (page: Page) => {
  await page.goto("/bd/account");
  const menu = page.getByRole("button", { name: "Logout" });
  if (!(await menu.isVisible())) {
    await page.locator("[data-slot=sheet-trigger]").last().click();
  }
  await menu.click();
  await page.waitForURL("/bd/login");
};

test.describe("wishlist", () => {
  test("a guest's list moves into the account once and stays there after logout @phone", async ({
    page,
  }) => {
    const customer = await createCustomer();
    const [first, second] = await getProducts(2);
    await api(WISHLIST, {
      token: customer.token,
      body: { product_ids: [first.id] },
    });

    for (const { handle } of [first, second]) {
      await openProduct(page, handle);
      await heart(page).click();
      await expect(heart(page)).toHaveAttribute("aria-pressed", "true");
    }
    await page.goto("/bd/login");
    await logIn(page, customer.email, customer.password);
    await page.waitForURL("/bd/account");

    await page.goto("/bd/wishlist");
    await expect(cardNames(page)).toHaveCount(2);
    expect((await accountList(customer)).sort()).toEqual(
      [first.id, second.id].sort(),
    );
    expect(await browserList(page)).toBe("[]");

    await logOut(page);
    await page.goto("/bd/wishlist");
    await expect(page.getByText("Your wishlist is empty")).toBeVisible();
    expect(await accountList(customer)).toHaveLength(2);
  });

  test("products that didn't reach the account yet move there on logout", async ({
    page,
  }) => {
    const customer = await createCustomer();
    const [product] = await getProducts(1);
    await signIn(page, customer.token);
    await page.goto("/bd/account");
    await page.evaluate(
      (id) => localStorage.setItem("wishlist", JSON.stringify([id])),
      product.id,
    );

    await logOut(page);
    expect(await browserList(page)).toBe("[]");
    expect(await accountList(customer)).toEqual([product.id]);
  });

  test("a signed-in customer can add and remove products", async ({ page }) => {
    const customer = await createCustomer();
    await signIn(page, customer.token);
    const [product] = await getProducts(1);
    await openProduct(page, product.handle);

    await heart(page).click();
    await expect.poll(() => accountList(customer)).toEqual([product.id]);
    await page.reload();
    await expect(heart(page)).toHaveAttribute("aria-pressed", "true");

    await page.goto("/bd/wishlist");
    await expect(cardNames(page)).toHaveText([product.title]);
    await heart(page).click();
    await expect(
      page.getByText("Your wishlist is kept in your account."),
    ).toBeVisible();
    expect(await accountList(customer)).toEqual([]);
  });

  test("a failed change is undone with a message", async ({ page }) => {
    const customer = await createCustomer();
    const [product] = await getProducts(1);
    await api(WISHLIST, {
      token: customer.token,
      body: { product_ids: [product.id] },
    });
    await signIn(page, customer.token);
    await openProduct(page, product.handle);
    await expect(heart(page)).toHaveAttribute("aria-pressed", "true");

    await failServerActions(page);
    await heart(page).click();
    await expect(
      page.getByText("Your wishlist couldn't be changed. Please try again."),
    ).toBeVisible();
    await expect(heart(page)).toHaveAttribute("aria-pressed", "true");
    expect(await accountList(customer)).toEqual([product.id]);
  });
});

test.describe("reviews", () => {
  test("the page says why a review isn't possible @phone", async ({ page }) => {
    await openProduct(page);
    await expect(
      reviews(page).getByText("Sign in to review a product you bought."),
    ).toBeVisible();

    const customer = await createCustomer();
    await signIn(page, customer.token);
    await page.reload();
    await expect(
      reviews(page).getByText("Only customers who bought this product"),
    ).toBeVisible();

    await createOrder(customer.email, { token: customer.token });
    await page.reload();
    await expect(
      reviews(page).getByText("once it has been delivered"),
    ).toBeVisible();
    await expect(
      reviews(page).getByRole("button", { name: "Write a review" }),
    ).toHaveCount(0);
  });

  test("product cards show the rating with one request", async ({ page }) => {
    const [product] = await getProducts(1);
    let requests = 0;
    await page.route("**/store/reviews/ratings", (route) => {
      requests++;
      return route.fulfill({
        json: { ratings: { [product.id]: { average: 4.5, count: 2 } } },
      });
    });
    await page.goto("/bd/shop");
    await expect(
      page.getByRole("main").getByText("Rated 4.5 out of 5, 2 reviews"),
    ).toHaveCount(1);
    expect(requests).toBe(1);
  });

  test("search engines get a rating only when there are reviews", async () => {
    const [product] = (await api(`/store/products?handle=${TIGERS}`)).products;
    const getRating = (average: number | null, count: number) =>
      getProductJsonLd(product, "bd", { average, count }).aggregateRating;
    expect(getRating(4.5, 2)).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.5,
      reviewCount: 2,
    });
    expect(getRating(null, 0)).toBeUndefined();
    expect(
      getProductJsonLd(product, "bd", null).aggregateRating,
    ).toBeUndefined();
  });

  // Delivering an order and approving a review need an admin
  test("write, publish, edit and delete a review", async ({ page }) => {
    test.setTimeout(150_000);
    const email = process.env.E2E_ADMIN_EMAIL;
    const password = process.env.E2E_ADMIN_PASSWORD;
    test.skip(!email || !password, "Needs E2E_ADMIN_EMAIL and _PASSWORD");
    const { token: admin } = await api("/auth/user/emailpass", {
      body: { email, password },
    });

    const customer = await createCustomer();
    const { id: orderId } = await createOrder(customer.email, {
      token: customer.token,
    });
    const { order } = await api(`/admin/orders/${orderId}`, { token: admin });
    const { order: fulfilled } = await api(
      `/admin/orders/${orderId}/fulfillments?fields=fulfillments.id`,
      {
        token: admin,
        body: {
          items: order.items.map(({ id }: { id: string }) => ({
            id,
            quantity: 1,
          })),
        },
      },
    );
    await api(
      `/admin/orders/${orderId}/fulfillments/${fulfilled.fulfillments[0].id}/mark-as-delivered`,
      { token: admin, body: {} },
    );

    await signIn(page, customer.token);
    await openProduct(page);
    const section = reviews(page);
    await section.getByRole("button", { name: "Write a review" }).click();
    await section.getByRole("button", { name: "Send review" }).click();
    await expect(section.getByText("Please choose a rating")).toBeVisible();
    await expect(section.getByText("Please write your review")).toBeVisible();

    // By keyboard
    await section.getByRole("radio", { name: "1 star" }).focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await expect(section.getByRole("radio", { name: "4 stars" })).toBeChecked();
    const text = `Fits well ${customer.email}`;
    await section.getByLabel("Your review").fill(text);
    await section.getByRole("button", { name: "Send review" }).click();
    await expect(section.getByText("Waiting for approval")).toBeVisible();
    await expect(section.getByRole("listitem").getByText(text)).toHaveCount(0);

    const { reviews: pending } = await api(
      "/admin/reviews?status=pending&limit=100",
      { token: admin },
    );
    const review = pending.find((r: { content: string }) => r.content === text);
    await api(`/admin/reviews/${review.id}`, {
      token: admin,
      body: { status: "approved", updated_at: review.updated_at },
    });
    // The public list is cached for a minute
    await expect(async () => {
      await page.reload();
      const published = section.getByRole("listitem").filter({ hasText: text });
      await expect(published).toContainText("Karim H.", { timeout: 1000 });
    }).toPass({ timeout: 90_000 });

    await section.getByRole("button", { name: "Edit" }).click();
    await section.getByLabel("Title (optional)").fill("Second thoughts");
    await section.getByRole("button", { name: "Send review" }).click();
    await expect(section.getByText("Waiting for approval")).toBeVisible();
    await expect(section.getByRole("listitem").getByText(text)).toHaveCount(0);

    await section.getByRole("button", { name: "Delete" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(
      section.getByRole("button", { name: "Write a review" }),
    ).toBeVisible();
  });
});

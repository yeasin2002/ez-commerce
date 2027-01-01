import type { APIRequestContext, Page } from "@playwright/test";
import { JsonLd } from "../src/components/shared/json-ld";
import { getProductJsonLd } from "../src/lib/util/json-ld";
import {
  api,
  createCustomer,
  createOrder,
  expect,
  openProduct,
  signIn,
  test,
  TIGERS,
  uniqueEmail,
} from "./helpers";

const CATEGORY = "club-jerseys";
const COLLECTION = "new-arrivals";
const PUBLIC_PAGES = [
  "",
  "/shop",
  "/about",
  "/contact",
  "/shipping-policy",
  "/return-policy",
  "/terms-and-conditions",
  "/privacy-policy",
];

const names = (page: Page) =>
  page.getByRole("main").getByRole("heading", { level: 4 });
const filters = (page: Page) => page.getByRole("complementary");

/** The category or collection behind a page, with the titles of its products. */
const getListing = async (
  kind: "categories" | "collections",
  handle: string,
) => {
  const [route, key, filter] =
    kind === "categories"
      ? (["product-categories", "product_categories", "category_id"] as const)
      : (["collections", "collections", "collection_id"] as const);
  const [listing] = (await api(`/store/${route}?handle=${handle}`))[key];
  const { products } = await api(
    `/store/products?${filter}[]=${listing.id}&fields=title&limit=100`,
  );
  return {
    title: (listing.name ?? listing.title) as string,
    description: listing.description as string | undefined,
    products: products.map((p: { title: string }) => p.title) as string[],
  };
};

/** Tags of a page as a crawler receives them, before any JavaScript. */
const getMeta = async (request: APIRequestContext, path: string) => {
  const response = await request.get(path);
  const html = await response.text();
  const find = (pattern: RegExp) => html.match(pattern)?.[1];
  return {
    status: response.status(),
    title: find(/<title>([^<]*)<\/title>/),
    description: find(/<meta name="description" content="([^"]*)"/),
    robots: find(/<meta name="robots" content="([^"]*)"/),
    canonical: find(/<link rel="canonical" href="([^"]*)"/),
  };
};

test.describe("category and collection pages", () => {
  for (const [kind, handle] of [
    ["categories", CATEGORY],
    ["collections", COLLECTION],
  ] as const) {
    test(`/${kind}/${handle} shows its products without JavaScript`, async ({
      browser,
    }) => {
      const listing = await getListing(kind, handle);
      expect(listing.products.length).toBeGreaterThan(0);
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.goto(`/bd/${kind}/${handle}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        listing.title,
      );
      if (listing.description) {
        await expect(page.getByText(listing.description)).toBeVisible();
      }
      const shown = await names(page).allTextContents();
      expect(shown.sort()).toEqual(listing.products.sort());
      await context.close();
    });
  }

  test("an unknown category or collection is a 404 page", async ({ page }) => {
    for (const [path, heading] of [
      ["/bd/categories/nope", "Category Not Found"],
      ["/bd/collections/nope", "Collection Not Found"],
    ]) {
      const response = await page.goto(path);
      expect(response!.status(), path).toBe(404);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Back to Shop" }),
      ).toHaveAttribute("href", "/bd/shop");
    }
  });

  test("filters and sorting work and stay in the URL", async ({ page }) => {
    const path = `/bd/categories/${CATEGORY}`;
    await page.goto(path);
    await expect(names(page)).toHaveCount(5);
    // The category is fixed.
    await expect(filters(page).getByText("Category")).toHaveCount(0);

    await filters(page).getByRole("button", { name: "M", exact: true }).click();
    await filters(page).getByLabel("Minimum price").fill("1400");
    await filters(page).getByLabel("Maximum price").fill("1500");
    await filters(page).getByRole("button", { name: "Apply" }).click();
    const expected = [
      "FC Barcelona 2024/25 Home Jersey",
      "Real Madrid 2024/25 Home Jersey",
    ];
    await expect(names(page)).toHaveText(expected);
    await expect(page).toHaveURL(/size=M/);
    await expect(page).toHaveURL(/minPrice=1400&maxPrice=1500/);
    await page
      .getByRole("combobox")
      .filter({ hasText: "Alphabetically" })
      .selectOption("za");
    await expect(names(page)).toHaveText(expected.toReversed());
    await expect(page).toHaveURL(/sort=za/);
    await page.reload();
    await expect(names(page)).toHaveText(expected.toReversed());

    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(names(page)).toHaveCount(5);
    await expect(page).toHaveURL(`${path}?sort=za`);
  });

  test("the URL can't replace the category of the page", async ({ page }) => {
    await page.goto(`/bd/categories/${CATEGORY}?category=national-teams`);
    await expect(names(page)).toHaveCount(5);
    await expect(
      page.getByRole("button", { name: /^Remove filter/ }),
    ).toHaveCount(0);
  });

  test("a collection can be filtered by category", async ({ page }) => {
    await page.goto(`/bd/collections/${COLLECTION}`);
    await expect(names(page)).toHaveCount(7);
    await filters(page).getByRole("button", { name: "Club Jerseys" }).click();
    await expect(names(page)).toHaveCount(3);
    await expect(page).toHaveURL(
      `/bd/collections/${COLLECTION}?category=${CATEGORY}`,
    );
  });

  test("without products it offers the other categories @phone", async ({
    page,
  }) => {
    await page.goto(`/bd/categories/${CATEGORY}?minPrice=999999`);
    const main = page.getByRole("main");
    await expect(main.getByText("No products found")).toBeVisible();
    await expect(main.getByRole("link", { name: "Club Jerseys" })).toHaveCount(
      0,
    );
    await main.getByRole("link", { name: "National Teams" }).click();
    await expect(page).toHaveURL("/bd/categories/national-teams");
    await expect(names(page)).toHaveCount(6);
  });

  test("the pages fit a 375 px screen @phone-only @phone", async ({ page }) => {
    for (const path of [
      `/bd/categories/${CATEGORY}`,
      `/bd/collections/${COLLECTION}`,
      `/bd/shop/${TIGERS}`,
    ]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect.soft(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  test("the homepage links to every category page", async ({ page }) => {
    const { product_categories } = await api("/store/product-categories");
    await page.goto("/bd");
    for (const { handle } of product_categories) {
      await expect(
        page.locator(`main a[href="/bd/categories/${handle}"]`).first(),
      ).toBeVisible();
    }
    await expect(
      page.getByRole("link", { name: "Shop New Arrivals" }),
    ).toHaveAttribute("href", "/bd/collections/new-arrivals");
  });
});

test.describe("sitemap and robots", () => {
  test("the sitemap lists every public page and each one opens", async ({
    request,
  }) => {
    const response = await request.get("/sitemap.xml", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("xml");
    const paths = [
      ...(await response.text()).matchAll(/<loc>([^<]*)<\/loc>/g),
    ].map(([, url]) => new URL(url).pathname);

    const [{ product_categories }, { collections }, { products }] =
      await Promise.all([
        api("/store/product-categories?limit=100"),
        api("/store/collections?limit=100"),
        api("/store/products?limit=100&fields=handle"),
      ]);
    const getPaths = (prefix: string, list: { handle: string }[]) =>
      list.map(({ handle }) => `/bd/${prefix}/${encodeURIComponent(handle)}`);
    expect(paths.sort()).toEqual(
      [
        ...PUBLIC_PAGES.map((path) => `/bd${path}`),
        ...getPaths("categories", product_categories),
        ...getPaths("collections", collections),
        ...getPaths("shop", products),
      ].sort(),
    );

    const broken: string[] = [];
    for (const path of paths) {
      const status = (await request.get(path, { maxRedirects: 0 })).status();
      if (status !== 200) broken.push(`${status} ${path}`);
    }
    expect(broken).toEqual([]);
  });

  test("robots.txt allows crawling and names the sitemap", async ({
    request,
  }) => {
    const response = await request.get("/robots.txt", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).toMatch(/^User-Agent: \*\s+Allow: \/$/m);
    expect(text).not.toContain("Disallow");
    expect(text).toMatch(/^Sitemap: https?:\/\/[^/]+\/sitemap\.xml$/m);
  });
});

test.describe("titles, descriptions and indexing", () => {
  test("public pages can be indexed and have their own title", async ({
    request,
  }) => {
    const titles = new Set<string>();
    const paths = [
      ...PUBLIC_PAGES,
      `/categories/${CATEGORY}`,
      `/collections/${COLLECTION}`,
      `/shop/${TIGERS}`,
    ];
    for (const path of paths) {
      const meta = await getMeta(request, `/bd${path}?sort=az`);
      expect.soft(meta.status, path).toBe(200);
      expect.soft(meta.title, path).toContain("EzCommerce");
      expect.soft(meta.description?.length, path).toBeGreaterThan(20);
      expect.soft(meta.robots, path).toBeUndefined();
      expect.soft(new URL(meta.canonical!).pathname, path).toBe(`/bd${path}`);
      expect.soft(new URL(meta.canonical!).search, path).toBe("");
      titles.add(meta.title!);
    }
    expect(titles.size).toBe(paths.length);
  });

  test("a link with the product ID names the page with the handle", async ({
    request,
  }) => {
    const { products } = await api(`/store/products?handle=${TIGERS}`);
    const meta = await getMeta(request, `/bd/shop/${products[0].id}`);
    expect(new URL(meta.canonical!).pathname).toBe(`/bd/shop/${TIGERS}`);
  });

  test("private pages are not indexed", async ({ page }) => {
    const customer = await createCustomer();
    const order = await createOrder(uniqueEmail());
    const request = page.context().request;
    const check = async (path: string) => {
      const meta = await getMeta(request, `/bd${path}`);
      expect.soft(meta.status, path).toBe(200);
      expect.soft(meta.robots, path).toContain("noindex");
      expect.soft(meta.title, path).toMatch(/^.+ \| EzCommerce$/);
      expect.soft(meta.description, path).toBeTruthy();
    };
    // The login pages send signed-in customers to their account.
    for (const path of [
      "/cart",
      "/wishlist",
      "/checkout",
      "/login",
      "/register",
      "/forgot-password",
      "/verify-email",
      `/order/${order.id}/confirmed`,
    ]) {
      await check(path);
    }
    await signIn(page, customer.token);
    for (const path of [
      "/account",
      "/account/orders",
      "/account/addresses",
      "/account/profile",
      "/account/security",
    ]) {
      await check(path);
    }
  });
});

test.describe("product data for search results", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getJsonLd = async (page: Page, type: string): Promise<any> => {
    const scripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    return scripts
      .map((text) => JSON.parse(text))
      .find((data) => data["@type"] === type);
  };

  test("the offer matches the price and stock on the page", async ({
    page,
  }) => {
    await openProduct(page);
    const product = await getJsonLd(page, "Product");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      product.name,
    );
    const { price, priceCurrency, availability } = product.offers;
    const shown = page
      .getByRole("main")
      .getByText(/^BDT\s[\d,.]+$/)
      .first();
    const text = (await shown.innerText()).replace(/\s/g, " ");
    expect(text).toBe(
      `${priceCurrency} ${price.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
    );
    expect(availability).toBe("https://schema.org/InStock");
    expect(new URL(product.url).pathname).toBe(`/bd/shop/${TIGERS}`);
    expect(product.image.length).toBeGreaterThan(0);
    // Search engines get the rating that visitors see, and none without reviews
    const { ratingValue, reviewCount } = product.aggregateRating ?? {};
    const reviews = page.getByRole("region", { name: "Reviews" });
    if (reviewCount) {
      await expect(reviews).toContainText(ratingValue.toFixed(1));
      await expect(reviews).toContainText(
        `${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`,
      );
    } else {
      await expect(reviews.getByText(/^\d+ reviews?$/)).toHaveCount(0);
    }
  });

  test("the breadcrumb data matches the links on the page", async ({
    page,
  }) => {
    await openProduct(page);
    const { itemListElement } = await getJsonLd(page, "BreadcrumbList");
    const nav = page.getByRole("navigation", { name: "Breadcrumb" });
    const links = await nav
      .getByRole("link")
      .evaluateAll((all) =>
        all.map((a) => [a.textContent, (a as HTMLAnchorElement).pathname]),
      );
    expect(links).toHaveLength(3);
    expect(links[2][1]).toMatch(/^\/bd\/categories\//);
    expect(
      itemListElement.map((item: { name: string; item: string }) => [
        item.name,
        new URL(item.item).pathname,
      ]),
    ).toEqual([
      ...links,
      [await nav.locator("[aria-current]").innerText(), `/bd/shop/${TIGERS}`],
    ]);
  });

  const variant = (value: string, amount: number, stock: number) => ({
    id: value,
    manage_inventory: true,
    inventory_quantity: stock,
    options: [{ option_id: "color", value }],
    calculated_price: {
      calculated_amount: amount,
      original_amount: amount,
      currency_code: "bdt",
      calculated_price: { price_list_type: null },
    },
  });
  const getOffer = (...variants: object[]) => {
    const values = [{ value: "Black" }, { value: "White" }];
    const product = {
      id: "prod_1",
      handle: "mug",
      title: "Mug",
      options: [{ id: "color", values }],
      variants,
    };
    return getProductJsonLd(
      product as unknown as Parameters<typeof getProductJsonLd>[0],
      "bd",
    ).offers;
  };

  test("availability follows the stock at the shown price", () => {
    const inStock = "https://schema.org/InStock";
    const outOfStock = "https://schema.org/OutOfStock";
    expect(
      getOffer(variant("Black", 350.5, 0), variant("White", 350.5, 2)),
    ).toMatchObject({
      price: 350.5,
      priceCurrency: "BDT",
      availability: inStock,
    });
    // Only a more expensive one is left.
    expect(
      getOffer(variant("Black", 350, 0), variant("White", 900, 2)),
    ).toMatchObject({ price: 350, availability: outOfStock });
    expect(
      getOffer({ ...variant("Black", 350, 0), allow_backorder: true }),
    ).toMatchObject({ availability: inStock });
    expect(
      getOffer({ ...variant("Black", 350, 1), calculated_price: null }),
    ).toBeUndefined();
  });

  test("text from the backend can't close the script", () => {
    const name = "</script><script>alert(1)</script>";
    const { __html: html } = JsonLd({ data: { name } }).props
      .dangerouslySetInnerHTML;
    expect(html).not.toContain("<");
    expect(JSON.parse(html)).toEqual({ name });
  });
});

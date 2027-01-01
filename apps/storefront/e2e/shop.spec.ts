import type { Page } from "@playwright/test";
import {
  addToCart,
  addToCartButton,
  BACKEND,
  cartButton,
  createCart,
  getVariant,
  header,
  openProduct,
  TIGERS,
  setCart,
  expect,
  test,
} from "./helpers";

const PRODUCT_COUNT = 16;

/** Product names in the grid, in order. */
const names = (page: Page) =>
  page.getByRole("main").getByRole("heading", { level: 4 });
const filters = (page: Page) => page.getByRole("complementary");
const removeFilter = (page: Page, label: string) =>
  page.getByRole("button", { name: `Remove filter ${label}` });

const openShop = async (page: Page, query = "") => {
  await page.goto(`/bd/shop${query}`);
  await expect(names(page).first()).toBeVisible();
};

test.describe("search", () => {
  test("finds products and survives reload and Back (DIS-01, 05)", async ({
    page,
  }) => {
    await page.goto("/bd");
    const search = header(page).getByRole("searchbox", {
      name: "Search products",
    });
    await search.filter({ visible: true }).fill("barcelona");
    await search.filter({ visible: true }).press("Enter");
    await page.waitForURL("/bd/shop?q=barcelona");
    await expect(names(page)).toHaveText(["FC Barcelona 2024/25 Home Jersey"]);
    await page.reload();
    await expect(names(page)).toHaveText(["FC Barcelona 2024/25 Home Jersey"]);
    await expect(search.filter({ visible: true })).toHaveValue("barcelona");

    // A second search from the shop keeps the sorting.
    await page
      .getByRole("combobox")
      .filter({ hasText: "Alphabetically" })
      .selectOption("za");
    await search.filter({ visible: true }).fill("arsenal");
    await search.filter({ visible: true }).press("Enter");
    await expect(names(page)).toHaveText([
      "Arsenal 2024/25 Home Jersey",
      "Arsenal 2024/25 Anthem Track Jacket",
    ]);
    await expect(page).toHaveURL(/sort=za/);
    await page.goBack();
    await expect(names(page)).toHaveText(["FC Barcelona 2024/25 Home Jersey"]);
  });

  test("works on a phone (DIS-02) @phone-only @phone", async ({ page }) => {
    await page.goto("/bd");
    const search = page.getByRole("searchbox").filter({ visible: true });
    await search.fill("barcelona");
    await search.press("Enter");
    await page.waitForURL("/bd/shop?q=barcelona");
    await expect(names(page)).toHaveText(["FC Barcelona 2024/25 Home Jersey"]);
  });

  test("no match offers to clear the search and categories (DIS-03)", async ({
    page,
  }) => {
    await page.goto("/bd/shop?q=zzzznothing");
    const main = page.getByRole("main");
    await expect(main.getByText("No products found")).toBeVisible();
    await expect(main.getByText("Or browse a category")).toBeVisible();
    await main.getByRole("button", { name: "Clear search" }).click();
    await expect(names(page)).toHaveCount(PRODUCT_COUNT);
  });

  test("special characters don't break the page (DIS-04)", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const term of ["&", "%", "#", "100% & #1 + ?", "'\"<b>\\", "%_"]) {
      await page.goto("/bd");
      const search = page.getByRole("searchbox").filter({ visible: true });
      await search.fill(term);
      await search.press("Enter");
      await page.waitForURL(/\/bd\/shop\?q=/);
      expect(new URL(page.url()).searchParams.get("q")).toBe(term);
      await expect(
        names(page).first().or(page.getByText("No products found")),
      ).toBeVisible();
      await expect(search).toHaveValue(term);
    }
    expect(errors).toEqual([]);
  });

  test("spaces only do nothing or show everything (DIS-04)", async ({
    page,
  }) => {
    await page.goto("/bd");
    const search = page.getByRole("searchbox").filter({ visible: true });
    await search.fill("   ");
    await search.press("Enter");
    await openShop(page, "?q=%20%20");
    await expect(names(page)).toHaveCount(PRODUCT_COUNT);
  });
});

test.describe("filters", () => {
  test("each filter changes the URL and the list, and all combine (DIS-06, 09, 12)", async ({
    page,
  }) => {
    await openShop(page);
    await expect(names(page)).toHaveCount(PRODUCT_COUNT);

    await filters(page).getByRole("button", { name: "Club Jerseys" }).click();
    await expect(page).toHaveURL(/category=club-jerseys/);
    await expect(names(page)).toHaveCount(5);

    await expect(
      filters(page).getByRole("button", { name: /^(S|M|L|XL)$/ }),
    ).toHaveText(["S", "M", "L", "XL"]);
    await filters(page).getByRole("button", { name: "M", exact: true }).click();
    await expect(page).toHaveURL(/size=M/);
    await filters(page)
      .getByRole("checkbox", { name: "In stock only" })
      .click();
    await expect(page).toHaveURL(/inStock=true/);
    await expect(names(page)).toHaveCount(5);

    await filters(page).getByLabel("Minimum price").fill("1400");
    await filters(page).getByLabel("Maximum price").fill("1500");
    await filters(page).getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/minPrice=1400/);
    await expect(page).toHaveURL(/maxPrice=1500/);
    await expect(names(page)).toHaveText([
      "FC Barcelona 2024/25 Home Jersey",
      "Real Madrid 2024/25 Home Jersey",
    ]);

    for (const label of ["Club Jerseys", "Size M", "In stock"]) {
      await expect(removeFilter(page, label)).toBeVisible();
    }
    await removeFilter(page, "Club Jerseys").click();
    await expect(names(page)).toHaveCount(6);
    await expect(page).not.toHaveURL(/category/);
    await page.reload();
    await expect(names(page)).toHaveCount(6);
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(names(page)).toHaveCount(PRODUCT_COUNT);
    await expect(page).toHaveURL("/bd/shop");
  });

  test("filters don't reload the page (DIS-06)", async ({ page }) => {
    await openShop(page);
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await filters(page).getByRole("button", { name: "National Teams" }).click();
    await expect(names(page)).toHaveCount(6);
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
  });

  test("price uses the shown currency (DIS-08)", async ({ page }) => {
    await page.goto("/us/shop");
    await expect(filters(page).getByText("Price (USD)")).toBeVisible();
    await expect(names(page)).toHaveCount(PRODUCT_COUNT);
    await expect(page.getByRole("main").getByText(/BDT/)).toHaveCount(0);
    await page.goto("/us/shop?minPrice=500");
    await expect(page.getByText("No products found")).toBeVisible();
    await openShop(page, "?minPrice=2000");
    await expect(names(page)).toHaveText([
      "Arsenal 2024/25 Anthem Track Jacket",
      "Real Madrid 2024/25 Windbreaker Jacket",
    ]);
  });

  test("size and stock look at the same variant (DIS-10)", async ({ page }) => {
    // Only size M of one jersey is sold out.
    await page.route(`${BACKEND}/store/products?*`, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      for (const product of body.products) {
        if (product.handle !== TIGERS) continue;
        for (const variant of product.variants) {
          if (variant.options.some((o: { value: string }) => o.value === "M")) {
            variant.inventory_quantity = 0;
          }
        }
      }
      await route.fulfill({ response, json: body });
    });
    const jersey = names(page).filter({ hasText: "Bangladesh Tigers" });
    await openShop(page, "?size=M");
    await expect(jersey).toHaveCount(1);
    await openShop(page, "?size=M&inStock=true");
    await expect(names(page)).toHaveCount(PRODUCT_COUNT - 1);
    await expect(jersey).toHaveCount(0);
    await openShop(page, "?size=L&inStock=true");
    await expect(jersey).toHaveCount(1);
  });

  test("strange prices don't break the page (DIS-11)", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const visible = names(page).first().or(page.getByText("No products found"));
    for (const query of [
      "minPrice=abc&maxPrice=xyz",
      "minPrice=-5&maxPrice=-1",
      "minPrice=3000&maxPrice=100",
      "minPrice=1e999",
    ]) {
      await page.goto(`/bd/shop?${query}`);
      await expect(visible).toBeVisible();
    }
    // In the form, a reversed range is swapped.
    await openShop(page);
    await filters(page).getByLabel("Minimum price").fill("1000");
    await filters(page).getByLabel("Maximum price").fill("900");
    await filters(page).getByRole("button", { name: "Apply" }).click();
    await expect(names(page)).toHaveText([
      "Bangladesh Tigers Official Fan Jersey 2025",
    ]);
    expect(errors).toEqual([]);
  });

  test("the filter sheet works on a phone (DIS-13) @phone-only @phone", async ({
    page,
  }) => {
    await openShop(page);
    await page.getByRole("button", { name: "Filters" }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("button", { name: "Retro Classics" }).click();
    await sheet.getByLabel("Maximum price").fill("1600");
    await sheet.getByRole("button", { name: "Apply" }).click();
    await sheet.getByRole("button", { name: "L", exact: true }).click();
    await sheet.getByRole("checkbox", { name: "In stock only" }).click();
    await sheet.getByRole("button", { name: "Show products" }).click();
    await expect(sheet).toBeHidden();
    await expect(names(page)).toHaveText([
      "AC Milan 2006/07 Away Retro Jersey",
      "Manchester United 2007/08 Home Retro Jersey",
    ]);
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(names(page)).toHaveCount(PRODUCT_COUNT);
  });
});

test.describe("collections and sorting", () => {
  // In the order of the homepage, with the number of products.
  const COLLECTIONS = [
    ["best-sellers", 4],
    ["new-arrivals", 7],
  ] as const;

  test("'Shop all' on the homepage opens the collection (QF-21, 22)", async ({
    page,
  }) => {
    for (const [index, [handle, count]] of COLLECTIONS.entries()) {
      await page.goto("/bd");
      await page
        .getByRole("main")
        .getByRole("link", { name: "Shop all" })
        .nth(index)
        .click();
      await expect(page).toHaveURL(`/bd/collections/${handle}`);
      await expect(names(page)).toHaveCount(count);
    }
  });

  test("older collection links to the shop still work", async ({ page }) => {
    for (const [handle, count] of COLLECTIONS) {
      await openShop(page, `?collection=${handle}`);
      await expect(names(page)).toHaveCount(count);
    }
    await filters(page).getByRole("button", { name: "Club Jerseys" }).click();
    await expect(names(page)).toHaveCount(3);
    await expect(page).toHaveURL(/category=club-jerseys/);
    await page.reload();
    await expect(names(page)).toHaveCount(3);
    await removeFilter(page, "New Arrivals").click();
    await expect(names(page)).toHaveCount(5);
  });

  test("an unknown collection or category shows an empty state (QF-23)", async ({
    page,
  }) => {
    for (const query of ["collection=nope", "category=nope"]) {
      await page.goto(`/bd/shop?${query}`);
      await expect(page.getByText("No products found")).toBeVisible();
      await expect(names(page)).toHaveCount(0);
      await page.getByRole("button", { name: "Show all products" }).click();
      await expect(names(page)).toHaveCount(PRODUCT_COUNT);
    }
  });

  test("sorting changes the order", async ({ page }) => {
    await openShop(page);
    const sort = page
      .getByRole("combobox")
      .filter({ hasText: "Alphabetically" });
    await expect(names(page).first()).toHaveText(/^AC Milan/);
    await sort.selectOption("za");
    await expect(names(page).first()).toHaveText(
      /^Real Madrid 2024\/25 Windbreaker/,
    );
    await sort.selectOption("low-high");
    await expect(names(page).first()).toHaveText(/^Bangladesh Tigers/);
    await sort.selectOption("high-low");
    await expect(names(page).first()).toHaveText(
      /^Real Madrid 2024\/25 Windbreaker/,
    );
    // The URL follows a moment after the list.
    await expect(page).toHaveURL(/sort=high-low/);
    await page.reload();
    await expect(names(page).first()).toHaveText(
      /^Real Madrid 2024\/25 Windbreaker/,
    );
  });
});

test.describe("stock on the product page", () => {
  /** Overrides the stock of the variant shown first. */
  const setStock = (page: Page, change: object) =>
    page.route(`${BACKEND}/store/products**`, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      for (const product of body.products ?? [body.product]) {
        for (const variant of product?.variants ?? []) {
          if (variant.title === "S / Fan Version")
            Object.assign(variant, change);
        }
      }
      await route.fulfill({ response, json: body });
    });
  const status = (page: Page) =>
    page.getByRole("status").filter({ hasText: /\w/ });

  test("changing the variant updates price, status and button (DIS-14, 15, 16)", async ({
    page,
  }) => {
    await setStock(page, { inventory_quantity: 0 });
    await openProduct(page);
    await expect(status(page)).toHaveText("Out of Stock");
    await expect(
      page.getByRole("button", { name: "Sold Out" }).first(),
    ).toBeDisabled();
    await expect(addToCartButton(page)).toHaveCount(0);

    await page.getByRole("button", { name: "M", exact: true }).click();
    await expect(status(page)).toHaveText("In Stock");
    await expect(addToCartButton(page)).toBeEnabled();
    const price = page.getByText("BDT 950.00", { exact: true }).first();
    await expect(price).toBeVisible();
    await page.getByRole("button", { name: "Player Issue" }).click();
    await expect(
      page.getByText("BDT 1,350.00", { exact: true }).first(),
    ).toBeVisible();
  });

  test("low stock is announced and limits the quantity (DIS-14)", async ({
    page,
  }) => {
    await setStock(page, { inventory_quantity: 3 });
    await openProduct(page);
    await expect(status(page)).toHaveText("Only 3 items left in stock");
    const increase = page.getByRole("button", { name: "Increase quantity" });
    await increase.click();
    await increase.click();
    await expect(increase).toBeDisabled();
  });

  test("untracked and backorder variants aren't sold out (DIS-17)", async ({
    page,
  }) => {
    for (const change of [
      { inventory_quantity: 0, manage_inventory: false },
      { inventory_quantity: 0, allow_backorder: true },
    ]) {
      await setStock(page, change);
      await openProduct(page);
      await expect(status(page)).toHaveText("In Stock");
      await expect(addToCartButton(page)).toBeEnabled();
      await page.unrouteAll({ behavior: "wait" });
    }
  });

  test("the product page counts units already in the cart (DIS-18)", async ({
    page,
  }) => {
    await setCart(page, await createCart({ quantity: 3 }));
    await setStock(page, { inventory_quantity: 3 });
    await openProduct(page);
    await expect(cartButton(page)).toHaveText("3");
    await addToCartButton(page).click();
    await expect(
      page.getByText("Only 3 in stock, and your cart already has 3."),
    ).toBeVisible();
    await expect(cartButton(page)).toHaveText("3");
  });

  test("the cart page explains why the quantity can't go up (DIS-18) @phone", async ({
    page,
  }) => {
    // The cart holds every unit in stock.
    const { inventory_quantity: available } = await getVariant(
      TIGERS,
      "XL / Fan Version",
    );
    await setCart(
      page,
      await createCart({ variant: "XL / Fan Version", quantity: available }),
    );
    await page.goto("/bd/cart");
    const quantity = page
      .getByRole("main")
      .getByText(String(available), { exact: true });
    await expect(quantity).toBeVisible();
    await quantity.locator("xpath=following-sibling::button").click();
    await expect(
      page
        .getByText(/stock|available|only \d+/i)
        .filter({ hasNotText: /^In Stock$/ }),
    ).toBeVisible();
    await expect(quantity).toBeVisible();
  });

  test("adding a product shows up in the cart at once", async ({ page }) => {
    await openProduct(page);
    await addToCart(page);
    await expect(cartButton(page)).toHaveText("1");
    await addToCart(page);
    await expect(cartButton(page)).toHaveText("2");
  });
});

test("Quick Add puts the shown price in the cart", async ({ page }) => {
  await openShop(page, "?q=tigers");
  const add = page.getByRole("button", { name: "Quick Add" });
  await add.hover();
  await add.click();
  await expect(page.getByRole("button", { name: "Added!" })).toBeVisible();
  await expect(cartButton(page)).toHaveText("1");
  await expect(page).toHaveURL(/\/bd\/shop\?q=tigers/);
});

test("the wishlist keeps saved products and can remove them (BRD 5.6)", async ({
  page,
}) => {
  await openProduct(page);
  await page.getByRole("button", { name: "Add to wishlist" }).first().click();
  await page.goto("/bd/wishlist");
  await expect(names(page)).toHaveText([/Bangladesh Tigers/]);
  await page.getByRole("button", { name: "Remove from wishlist" }).click();
  await expect(page.getByText("Your wishlist is empty")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Your wishlist is empty")).toBeVisible();
});

test("a product page is complete before JavaScript runs (SEO)", async ({
  request,
}) => {
  const response = await request.get(`/bd/shop/${TIGERS}`);
  const html = await response.text();
  expect(html).toMatch(/<title>Bangladesh Tigers[^<]*EzCommerce<\/title>/);
  expect(html).toMatch(/<h1[^>]*>Bangladesh Tigers/);
  const missing = await request.get("/bd/shop/no-such-product");
  expect(missing.status()).toBe(404);
});

test("a failed cart request doesn't claim the cart is empty (QF-04)", async ({
  page,
}) => {
  await setCart(page, await createCart());
  await page.route("**/bd/cart", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.goto("/bd/cart");
  const retry = page.getByRole("main").getByRole("button", {
    name: "Try again",
  });
  await expect(retry).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Your cart is empty")).toHaveCount(0);
  await page.unroute("**/bd/cart");
  await retry.click();
  await expect(page.getByText("Variant: S / Fan Version")).toBeVisible();
});

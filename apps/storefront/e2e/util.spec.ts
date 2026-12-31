import { expect, test } from "@playwright/test";
import type { HttpTypes } from "@medusajs/types";
import { contentLink } from "../src/lib/util/content-link";
import { mapStoreProductToProduct } from "../src/lib/util/map-product";

// Plain functions, without a browser or a server

test("best selling counts only real sales", () => {
  const soldCount = (metadata: Record<string, unknown> | null) =>
    mapStoreProductToProduct({
      id: "prod_1",
      metadata,
      variants: [],
    } as unknown as HttpTypes.StoreProduct).soldCount;
  expect(soldCount({ sold_count: 3, soldCount: 900 })).toBe(3);
  expect(soldCount({ sold_count: 0, soldCount: 900 })).toBe(0);
  expect(soldCount({ soldCount: 900 })).toBe(0);
  expect(soldCount(null)).toBe(0);
});

test("a link typed in the admin opens the store or another site", () => {
  for (const link of ["https://example.com/sale", "HTTPS://example.com/sale"]) {
    expect(contentLink(link, "bd")).toMatchObject({
      href: link,
      target: "_blank",
    });
  }
  expect(contentLink("/shop", "bd")).toEqual({ href: "/bd/shop" });
  expect(contentLink("/", "bd")).toEqual({ href: "/bd" });
});

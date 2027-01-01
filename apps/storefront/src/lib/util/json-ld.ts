import { SITE_URL } from "@/config/site";
import type { ReviewPage } from "@lib/api/reviews";
import { HttpTypes } from "@medusajs/types";
import { getProductPrice } from "./get-product-price";
import { findVariant, getDefaultOptions, getProductImages } from "./product";
import { getAvailableQuantity } from "./variant-stock";

export type Breadcrumb = { name: string; path: string };

const getUrl = (path: string) => new URL(path, SITE_URL).href;

export const getBreadcrumbJsonLd = (items: Breadcrumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: getUrl(path),
  })),
});

/** Describes a product to search engines, at the price its page shows first. */
export const getProductJsonLd = (
  product: HttpTypes.StoreProduct,
  countryCode: string,
  reviews?: Pick<ReviewPage, "average" | "count"> | null,
) => {
  const variant = findVariant(product, getDefaultOptions(product));
  const { variantPrice, cheapestPrice } = getProductPrice({
    product,
    variantId: variant?.id,
  });
  const price = variantPrice ?? cheapestPrice;
  const url = getUrl(`/${countryCode}/shop/${product.handle}`);
  // The first variant can be sold out while others at this price are not
  const isAvailable = product.variants?.some(
    (v) =>
      v.calculated_price?.calculated_amount ===
        price?.calculated_price_number && getAvailableQuantity(v) > 0,
  );

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description ?? undefined,
    image: getProductImages(product),
    sku: variant?.sku ?? undefined,
    url,
    offers: price
      ? {
          "@type": "Offer",
          url,
          price: price.calculated_price_number,
          priceCurrency: price.currency_code.toUpperCase(),
          availability: `https://schema.org/${isAvailable ? "InStock" : "OutOfStock"}`,
        }
      : undefined,
    aggregateRating: reviews?.count
      ? {
          "@type": "AggregateRating",
          ratingValue: reviews.average,
          reviewCount: reviews.count,
        }
      : undefined,
  };
};

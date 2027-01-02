"use client";

import { ProductCard } from "@/feature/home/ProductCard";
import { useProductsByIds } from "@lib/hooks/api/use-products";
import { useRecentlyViewed } from "@lib/hooks/use-recently-viewed";
import { mapStoreProductToProduct } from "@lib/util/map-product";

export function RecentlyViewed({
  currentProductId,
  countryCode,
}: {
  currentProductId: string;
  countryCode: string;
}) {
  const ids = useRecentlyViewed(currentProductId);
  const { data } = useProductsByIds(countryCode, ids);
  // Products that were removed from the store are not in the answer
  const products = ids.flatMap(
    (id) => data?.find((product) => product.id === id) ?? [],
  );

  if (products.length === 0) return null;

  return (
    <section
      aria-labelledby="recently-viewed"
      className="border-t border-hairline-soft py-16"
    >
      <h2
        id="recently-viewed"
        className="mb-10 text-center font-display text-4xl uppercase"
      >
        Recently Viewed
      </h2>
      <ul className="flex snap-x gap-4 overflow-x-auto pb-4 md:gap-6">
        {products.map((product) => (
          <li
            key={product.id}
            className="w-[calc(50%-0.5rem)] shrink-0 snap-start md:w-[calc(25%-1.125rem)]"
          >
            <ProductCard product={mapStoreProductToProduct(product)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

import { ProductCard } from "@/feature/home/ProductCard";
import { LISTING_FIELDS } from "@lib/api/products";
import { listProducts } from "@lib/data/products";
import { mapStoreProductToProduct } from "@lib/util/map-product";

const LIMIT = 4;

export async function RelatedProducts({
  currentProductId,
  countryCode,
}: {
  currentProductId: string;
  countryCode: string;
}) {
  // One extra, because the current product may be in the list
  const { response } = await listProducts({
    countryCode,
    queryParams: { fields: LISTING_FIELDS, order: "id", limit: LIMIT + 1 },
  });
  const related = response.products
    .filter((product) => product.id !== currentProductId)
    .slice(0, LIMIT);

  if (related.length === 0) return null;

  return (
    <section className="border-t border-hairline-soft py-16">
      <div className="mb-10 text-center">
        <h2 className="font-display text-4xl uppercase">You May Also Like</h2>
        <p className="mt-2 text-sm text-mute">More from our shop.</p>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
        {related.map((product) => (
          <ProductCard
            key={product.id}
            product={mapStoreProductToProduct(product)}
          />
        ))}
      </div>
    </section>
  );
}

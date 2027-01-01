import { mapStoreProductToProduct } from "@lib/util/map-product";
import { HttpTypes } from "@medusajs/types";
import Link from "next/link";
import { ProductCard } from "./ProductCard";

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex animate-pulse flex-col">
          <div className="aspect-3/4 w-full border border-hairline-soft bg-cloud" />
          <div className="mt-4 flex flex-col gap-2">
            <div className="h-3 w-1/4 rounded bg-cloud" />
            <div className="h-4 w-3/4 rounded bg-cloud" />
            <div className="mt-1 h-4 w-1/3 rounded bg-cloud" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface ProductGridProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  products: HttpTypes.StoreProduct[];
  viewAllHref: string;
}

export function ProductGrid({
  eyebrow,
  title,
  subtitle,
  products,
  viewAllHref,
}: ProductGridProps) {
  return (
    <section className="py-16">
      <div className="container-page">
        <div className="mb-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="text-xs uppercase tracking-[0.3em] text-mute">
              {eyebrow}
            </span>
            <h2 className="mt-2 font-display text-4xl md:text-5xl uppercase">
              {title}
            </h2>
            <p className="mt-2 text-sm text-mute">{subtitle}</p>
          </div>
          <Link
            href={viewAllHref}
            className="text-sm font-medium underline underline-offset-4 hover:text-mute transition-colors"
          >
            Shop all →
          </Link>
        </div>

        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={mapStoreProductToProduct(product)}
              />
            ))}
          </div>
        ) : (
          <div className="py-12 text-center text-sm text-mute">
            No products currently available in this collection.
          </div>
        )}
      </div>
    </section>
  );
}

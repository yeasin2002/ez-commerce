import { ProductCard, type Product } from "@/feature/home/ProductCard";
import { cn } from "@/lib/utils";

const GRID_CLASSES: Record<string, string> = {
  "grid-2": "grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6",
  "grid-3": "grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-10 md:gap-x-6",
  "grid-4":
    "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-10 md:gap-x-6",
  list: "flex flex-col gap-8 w-full",
};

// The view mode comes from the URL, so it can be anything.
const getGridClasses = (viewMode: string) =>
  GRID_CLASSES[viewMode] ?? GRID_CLASSES["grid-3"];

export function ShopGrid({
  products,
  viewMode,
}: {
  products: Product[];
  viewMode: string;
}) {
  return (
    <div className={getGridClasses(viewMode)}>
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          layout={viewMode === "list" ? "list" : "grid"}
          priority={index < 4}
        />
      ))}
    </div>
  );
}

export function ProductSkeletonGrid({ viewMode }: { viewMode: string }) {
  const isList = viewMode === "list";

  return (
    <div className={getGridClasses(viewMode)}>
      {Array.from({ length: 8 }, (_, index) => (
        <div
          key={index}
          className={cn(
            "flex animate-pulse",
            isList
              ? "w-full items-center gap-6 border-b border-hairline-soft pb-6"
              : "flex-col",
          )}
        >
          <div
            className={cn(
              "aspect-3/4 shrink-0 border border-hairline-soft bg-cloud",
              isList ? "w-28 sm:w-36" : "w-full",
            )}
          />
          <div className="mt-4 flex flex-1 flex-col gap-2">
            <div className="h-3 w-1/4 rounded bg-cloud" />
            <div className="h-4 w-3/4 rounded bg-cloud" />
            <div className="h-4 w-1/3 rounded bg-cloud" />
          </div>
        </div>
      ))}
    </div>
  );
}

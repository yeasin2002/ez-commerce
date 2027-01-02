"use client";

import { Button } from "@/components/ui/button";
import type { Product } from "@/feature/home/ProductCard";
import { useRegion } from "@lib/hooks/api/use-regions";
import { convertToLocale } from "@lib/util/money";
import { X } from "lucide-react";
import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import { ShopGrid, ProductSkeletonGrid } from "./ShopGrid";
import { getRatingLabel } from "./ShopSidebar";
import { ShopToolbar } from "./ShopToolbar";
import { useShopProducts, type ShopScope } from "./use-shop-products";

interface ShopContentProps {
  countryCode: string;
  scope?: ShopScope;
}

/** The part taken off the price on the card, not rounded. 0 without a discount. */
const getDiscount = ({ price, original }: Product) =>
  original && original > price ? (original - price) / original : 0;

export function ShopContent({ countryCode, scope }: ShopContentProps) {
  const [viewMode, setViewMode] = useQueryState(
    "view",
    parseAsString.withDefault("grid-4"),
  );
  const [sortBy, setSortBy] = useQueryState(
    "sort",
    parseAsString.withDefault("az"),
  );
  const { region } = useRegion(countryCode);
  const {
    filters,
    setFilters,
    clearFilters,
    categories,
    category,
    collection,
    products,
    isLoading,
    isError,
    isRefetching,
    refetch,
  } = useShopProducts(countryCode, scope);

  const otherCategories = categories.filter(
    ({ id }) => id !== scope?.categoryId,
  );
  const sortedProducts = [...products].sort((a, b) => {
    if (sortBy === "az") {
      return a.name.localeCompare(b.name, "en");
    }
    if (sortBy === "za") {
      return b.name.localeCompare(a.name, "en");
    }
    if (sortBy === "low-high") {
      return a.price - b.price;
    }
    if (sortBy === "high-low") {
      return b.price - a.price;
    }
    if (sortBy === "discount") {
      return (
        getDiscount(b) - getDiscount(a) || a.name.localeCompare(b.name, "en")
      );
    }
    if (sortBy === "best-selling") {
      return (b.soldCount || 0) - (a.soldCount || 0);
    }
    return 0;
  });

  const {
    q,
    size: sizes,
    color: colors,
    brand: brands,
    rating,
    minPrice,
    maxPrice,
    inStock,
  } = filters;
  const formatPrice = (amount: number) =>
    convertToLocale({ amount, currency_code: region?.currency_code ?? "" });

  const activeFilters: { label: string; clear: () => void }[] = [];
  if (q.trim()) {
    activeFilters.push({
      label: `Search: ${q.trim()}`,
      clear: () => setFilters({ q: null }),
    });
  }
  if (filters.category) {
    activeFilters.push({
      label: category?.name ?? filters.category,
      clear: () => setFilters({ category: null }),
    });
  }
  if (filters.collection) {
    activeFilters.push({
      label: collection?.title ?? filters.collection,
      clear: () => setFilters({ collection: null }),
    });
  }
  sizes.forEach((size) =>
    activeFilters.push({
      label: `Size ${size}`,
      clear: () => setFilters({ size: sizes.filter((s) => s !== size) }),
    }),
  );
  colors.forEach((color) =>
    activeFilters.push({
      label: `Colour ${color}`,
      clear: () => setFilters({ color: colors.filter((c) => c !== color) }),
    }),
  );
  brands.forEach((brand) =>
    activeFilters.push({
      label: `Brand ${brand}`,
      clear: () => setFilters({ brand: brands.filter((b) => b !== brand) }),
    }),
  );
  if (rating !== null) {
    activeFilters.push({
      label: getRatingLabel(rating),
      clear: () => setFilters({ rating: null }),
    });
  }
  if (minPrice !== null) {
    activeFilters.push({
      label: `From ${formatPrice(minPrice)}`,
      clear: () => setFilters({ minPrice: null }),
    });
  }
  if (maxPrice !== null) {
    activeFilters.push({
      label: `Up to ${formatPrice(maxPrice)}`,
      clear: () => setFilters({ maxPrice: null }),
    });
  }
  if (inStock) {
    activeFilters.push({
      label: "In stock",
      clear: () => setFilters({ inStock: null }),
    });
  }

  return (
    <div className="min-w-0 flex-1">
      <ShopToolbar
        activeMode={viewMode}
        onModeChange={(mode) => setViewMode(mode)}
        sortBy={sortBy}
        onSortChange={(sort) => setSortBy(sort)}
        onRefetch={refetch}
        isRefetching={isRefetching}
      />

      {activeFilters.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-2">
          {activeFilters.map((filter) => (
            <Button
              key={filter.label}
              variant="secondary"
              className="max-w-full rounded-full"
              aria-label={`Remove filter ${filter.label}`}
              onClick={filter.clear}
            >
              <span className="truncate">{filter.label}</span>
              <X />
            </Button>
          ))}
          <Button
            variant="link"
            className="rounded-full"
            onClick={clearFilters}
          >
            Clear all
          </Button>
        </div>
      )}

      {isLoading ? (
        <ProductSkeletonGrid viewMode={viewMode} />
      ) : isError ? (
        <div className="py-16 text-center">
          <p className="mb-6 text-sm text-mute">Products could not be loaded.</p>
          <Button size="lg" className="rounded-full" onClick={refetch}>
            Try again
          </Button>
        </div>
      ) : sortedProducts.length > 0 ? (
        <ShopGrid products={sortedProducts} viewMode={viewMode} />
      ) : (
        <div className="py-16 text-center">
          <p className="text-lg font-semibold">No products found</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {q.trim() && (
              <Button
                size="lg"
                className="rounded-full"
                onClick={() => setFilters({ q: null })}
              >
                Clear search
              </Button>
            )}
            {activeFilters.length > 0 && (
              <Button
                size="lg"
                variant="outline"
                className="rounded-full"
                onClick={clearFilters}
              >
                Show all products
              </Button>
            )}
          </div>
          {otherCategories.length > 0 && (
            <>
              <p className="mt-10 text-sm text-mute">Or browse a category</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {otherCategories.map((c) => (
                  <Button
                    key={c.id}
                    asChild
                    variant="outline"
                    className="rounded-full"
                  >
                    <Link href={`/${countryCode}/categories/${c.handle}`}>
                      {c.name}
                    </Link>
                  </Button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

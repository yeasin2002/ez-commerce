import { useCategories } from "@lib/hooks/api/use-categories";
import { useCollectionByHandle } from "@lib/hooks/api/use-collections";
import { useProducts } from "@lib/hooks/api/use-products";
import { mapStoreProductToProduct } from "@lib/util/map-product";
import { getAvailableQuantity } from "@lib/util/variant-stock";
import { HttpTypes } from "@medusajs/types";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsString,
  useQueryStates,
} from "nuqs";

const FILTERS = {
  q: parseAsString.withDefault(""),
  category: parseAsString,
  collection: parseAsString,
  size: parseAsArrayOf(parseAsString).withDefault([]),
  minPrice: parseAsFloat,
  maxPrice: parseAsFloat,
  inStock: parseAsBoolean.withDefault(false),
};

/** What a category or collection page fixes. It overrides the URL. */
export type ShopScope = { categoryId?: string; collectionId?: string };

const getSize = (variant: HttpTypes.StoreProductVariant) =>
  variant.options?.find((o) => o.option?.title?.toLowerCase() === "size")
    ?.value;

/** The shop filters from the URL and the products that match them. */
export function useShopProducts(countryCode: string, scope: ShopScope = {}) {
  const [urlFilters, setFilters] = useQueryStates(FILTERS);
  const filters = {
    ...urlFilters,
    category: scope.categoryId ? null : urlFilters.category,
    collection: scope.collectionId ? null : urlFilters.collection,
  };
  const { size: sizes, minPrice, maxPrice, inStock } = filters;

  const categories = useCategories();
  const collection = useCollectionByHandle(filters.collection || "");
  // Links use the handle; the id is accepted for older shared links
  const category = categories.data?.find(
    (c) => c.handle === filters.category || c.id === filters.category,
  );

  const isResolving =
    (!!filters.category && categories.isLoading) ||
    (!!filters.collection && collection.isLoading);
  const query = useProducts(
    countryCode,
    {
      q: filters.q.trim(),
      // An unknown handle is passed on as is, which matches no products
      categoryId:
        scope.categoryId ?? category?.id ?? filters.category ?? undefined,
      collectionId:
        scope.collectionId ??
        collection.data?.id ??
        filters.collection ??
        undefined,
    },
    !isResolving,
  );
  const allProducts = query.data ?? [];

  const products = allProducts
    // One variant has to match both the size and the stock filter
    .filter(
      (product) =>
        (sizes.length === 0 && !inStock) ||
        product.variants?.some(
          (v) =>
            (sizes.length === 0 || sizes.includes(getSize(v) ?? "")) &&
            (!inStock || getAvailableQuantity(v) > 0),
        ),
    )
    .map(mapStoreProductToProduct)
    // Compares the price shown on the card
    .filter(
      (product) =>
        (minPrice === null && maxPrice === null) ||
        (!!product.calculatedPrice &&
          product.price >= (minPrice ?? 0) &&
          product.price <= (maxPrice ?? Infinity)),
    );

  const availableSizes = [
    ...new Set(
      allProducts.flatMap((p) => (p.variants ?? []).map(getSize)),
    ),
  ].filter((size): size is string => !!size);

  const isError =
    query.isError ||
    (!!filters.category && categories.isError) ||
    (!!filters.collection && collection.isError);

  return {
    filters,
    setFilters,
    clearFilters: () => setFilters(null),
    categories: categories.data ?? [],
    category,
    collection: collection.data,
    products,
    availableSizes,
    isLoading: !isError && query.isPending,
    isError,
    isRefetching: query.isRefetching,
    refetch: () => {
      if (categories.isError) categories.refetch();
      if (collection.isError) collection.refetch();
      query.refetch();
    },
  };
}

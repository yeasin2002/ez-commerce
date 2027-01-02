import { useCategories } from "@lib/hooks/api/use-categories";
import { useCollectionByHandle } from "@lib/hooks/api/use-collections";
import { useProducts } from "@lib/hooks/api/use-products";
import { useRatings } from "@lib/hooks/api/use-reviews";
import { getCategoryIds } from "@lib/util/category-tree";
import { mapStoreProductToProduct } from "@lib/util/map-product";
import { getAvailableQuantity } from "@lib/util/variant-stock";
import { HttpTypes } from "@medusajs/types";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from "nuqs";

const FILTERS = {
  q: parseAsString.withDefault(""),
  category: parseAsString,
  collection: parseAsString,
  size: parseAsArrayOf(parseAsString).withDefault([]),
  color: parseAsArrayOf(parseAsString).withDefault([]),
  brand: parseAsArrayOf(parseAsString).withDefault([]),
  rating: parseAsInteger,
  minPrice: parseAsFloat,
  maxPrice: parseAsFloat,
  inStock: parseAsBoolean.withDefault(false),
};

/** What a category or collection page fixes. It overrides the URL. */
export type ShopScope = {
  categoryId?: string;
  /** The category and its sub-categories. Goes with `categoryId`. */
  categoryIds?: string[];
  collectionId?: string;
};

const getOption = (
  variant: HttpTypes.StoreProductVariant,
  ...titles: string[]
) =>
  variant.options?.find((o) =>
    titles.includes(o.option?.title?.trim().toLowerCase() ?? ""),
  )?.value;
const getSize = (variant: HttpTypes.StoreProductVariant) =>
  getOption(variant, "size");
const getColor = (variant: HttpTypes.StoreProductVariant) =>
  getOption(variant, "color", "colour");
/** Staff enter the brand as the product type. */
const getBrand = (product: HttpTypes.StoreProduct) => product.type?.value;

// Staff type these by hand, so "Red" and "red" are the same choice
const toKey = (value?: string) => value?.trim().toLowerCase() ?? "";
const matches = (selected: string[], value?: string) =>
  selected.length === 0 || selected.some((s) => toKey(s) === toKey(value));
/** The different values in A-Z order, without empty ones. */
const getChoices = (values: (string | undefined)[]) =>
  [
    ...new Map(
      values.flatMap((v) => (v?.trim() ? [[toKey(v), v.trim()]] : [])),
    ).values(),
  ].sort((a, b) => a.localeCompare(b, "en"));

/** The shop filters from the URL and the products that match them. */
export function useShopProducts(countryCode: string, scope: ShopScope = {}) {
  const [urlFilters, setFilters] = useQueryStates(FILTERS);
  const filters = {
    ...urlFilters,
    category: scope.categoryId ? null : urlFilters.category,
    collection: scope.collectionId ? null : urlFilters.collection,
  };
  const {
    size: sizes,
    color: colors,
    brand: brands,
    rating: minRating,
    minPrice,
    maxPrice,
    inStock,
  } = filters;
  const ratings = useRatings();
  const hasRating = (productId: string, stars: number) =>
    (ratings.data?.[productId]?.average ?? 0) >= stars;

  const categories = useCategories();
  const collection = useCollectionByHandle(filters.collection || "");
  // Links use the handle; the id is accepted for older shared links
  const category = categories.data?.find(
    (c) => c.handle === filters.category || c.id === filters.category,
  );

  const getFilterIds = () => {
    if (category) return getCategoryIds(categories.data ?? [], category.id);
    // An unknown handle is passed on as is, which matches no products
    return filters.category ? [filters.category] : undefined;
  };

  const isResolving =
    (!!filters.category && categories.isLoading) ||
    (!!filters.collection && collection.isLoading);
  const query = useProducts(
    countryCode,
    {
      q: filters.q.trim(),
      categoryIds: scope.categoryIds ?? getFilterIds(),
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
    .filter(
      (product) =>
        matches(brands, getBrand(product)) &&
        (minRating === null || hasRating(product.id, minRating)),
    )
    // One variant has to match the size, colour and stock filters together
    .filter(
      (product) =>
        (sizes.length === 0 && colors.length === 0 && !inStock) ||
        product.variants?.some(
          (v) =>
            (sizes.length === 0 || sizes.includes(getSize(v) ?? "")) &&
            matches(colors, getColor(v)) &&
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

  const availableColors = getChoices(
    allProducts.flatMap((p) => (p.variants ?? []).map(getColor)),
  );
  const availableBrands = getChoices(allProducts.map(getBrand));
  const availableRatings = [4, 3, 2, 1].filter((stars) =>
    allProducts.some((p) => hasRating(p.id, stars)),
  );

  const isError =
    query.isError ||
    (minRating !== null && ratings.isError) ||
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
    availableColors,
    availableBrands,
    availableRatings,
    isLoading: 
      !isError &&
      (query.isPending || (minRating !== null && ratings.isPending)),
    isError,
    isRefetching: query.isRefetching,
    refetch: () => {
      if (categories.isError) categories.refetch();
      if (collection.isError) collection.refetch();
      if (ratings.isError) ratings.refetch();
      query.refetch();
    },
  };
}

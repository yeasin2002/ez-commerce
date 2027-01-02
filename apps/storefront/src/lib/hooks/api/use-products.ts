import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { HttpTypes } from "@medusajs/types";
import { productsApi } from "@lib/api/products";
import { useRegion } from "./use-regions";

export const PRODUCT_KEYS = {
  all: () => ["products"] as const,
  lists: () => ["products", "list"] as const,
  list: (queryParams: Record<string, unknown>) =>
    ["products", "list", queryParams] as const,
  detail: (id: string, queryParams?: Record<string, unknown>) =>
    ["products", "detail", id, queryParams] as const,
};

/** Every product matching the search term, one of the categories and the collection. */
export const useProducts = (
  countryCode: string,
  filters: { q?: string; categoryIds?: string[]; collectionId?: string } = {},
  enabled = true,
) => {
  const { region, isError: isRegionError } = useRegion(countryCode);
  const { q, categoryIds, collectionId } = filters;

  const query = useQuery({
    queryKey: PRODUCT_KEYS.list({
      q,
      categoryIds,
      collectionId,
      regionId: region?.id,
    }),
    queryFn: () =>
      productsApi.listAll({
        region_id: region!.id,
        ...(q ? { q } : {}),
        ...(categoryIds ? { category_id: categoryIds } : {}),
        ...(collectionId ? { collection_id: [collectionId] } : {}),
      }),
    enabled: enabled && !!region,
  });

  return { ...query, isError: query.isError || isRegionError };
};

/** Products by ID, e.g. for the wishlist. */
export const useProductsByIds = (countryCode: string, ids: string[]) => {
  const { region } = useRegion(countryCode);

  return useQuery({
    queryKey: PRODUCT_KEYS.list({ ids, regionId: region?.id }),
    queryFn: () => productsApi.listAll({ id: ids, region_id: region!.id }),
    enabled: ids.length > 0 && !!region,
    placeholderData: keepPreviousData,
  });
};

/** Starts with the server-rendered product and refreshes its price and stock. */
export const useLiveProduct = (
  initialProduct: HttpTypes.StoreProduct,
  regionId?: string,
) => {
  const { data } = useQuery({
    queryKey: PRODUCT_KEYS.detail(initialProduct.id, { regionId }),
    queryFn: () =>
      productsApi.retrieve(initialProduct.id, { region_id: regionId }),
    initialData: initialProduct,
    staleTime: 0,
  });
  return data;
};

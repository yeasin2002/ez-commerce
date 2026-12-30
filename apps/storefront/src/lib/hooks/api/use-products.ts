import { useQuery } from "@tanstack/react-query";
import { productsApi } from "@lib/api/products";
import { useRegion } from "./use-regions";
import { useCollectionByHandle } from "./use-collections";

export const PRODUCT_KEYS = {
  all: () => ["products"] as const,
  lists: () => ["products", "list"] as const,
  list: (queryParams: Record<string, unknown>) =>
    ["products", "list", queryParams] as const,
  collection: (collectionHandle: string, queryParams: Record<string, unknown>) =>
    ["products", "collection", collectionHandle, queryParams] as const,
  detail: (id: string, queryParams?: Record<string, unknown>) =>
    ["products", "detail", id, queryParams] as const,
};

/** Every product matching the search term, category and collection. */
export const useProducts = (
  countryCode: string,
  filters: { q?: string; categoryId?: string; collectionId?: string } = {},
  enabled = true,
) => {
  const { region, isError: isRegionError } = useRegion(countryCode);
  const { q, categoryId, collectionId } = filters;

  const query = useQuery({
    queryKey: PRODUCT_KEYS.list({ q, categoryId, collectionId, regionId: region?.id }),
    queryFn: () =>
      productsApi.listAll({
        region_id: region!.id,
        ...(q ? { q } : {}),
        ...(categoryId ? { category_id: [categoryId] } : {}),
        ...(collectionId ? { collection_id: [collectionId] } : {}),
      }),
    enabled: enabled && !!region,
  });

  return { ...query, isError: query.isError || isRegionError };
};

export const useCollectionProducts = (
  countryCode: string,
  collectionHandle?: string,
  limit: number = 8,
) => {
  const { region } = useRegion(countryCode);
  const { data: collection, isLoading: isCollectionLoading } =
    useCollectionByHandle(collectionHandle || "");

  const query = useQuery({
    queryKey: PRODUCT_KEYS.collection(collectionHandle || "", {
      countryCode,
      regionId: region?.id,
      collectionId: collection?.id,
      limit,
    }),
    queryFn: async () => {
      if (!collection?.id) {
        return { products: [], count: 0 };
      }
      return productsApi.list({
        collection_id: [collection.id],
        limit,
        ...(region?.id ? { region_id: region.id } : {}),
      });
    },
    enabled: !!region && !!collection?.id && !!collectionHandle,
  });

  return {
    ...query,
    isLoading: isCollectionLoading || (!!collectionHandle && query.isLoading),
    collection,
  };
};

export const useProduct = (id: string, countryCode?: string) => {
  const { region } = useRegion(countryCode);

  return useQuery({
    queryKey: PRODUCT_KEYS.detail(id, { countryCode, regionId: region?.id }),
    queryFn: () =>
      productsApi.retrieve(
        id,
        region?.id ? { region_id: region.id } : undefined,
      ),
    enabled: !!id && !!region,
  });
};

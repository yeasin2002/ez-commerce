"use server";

import { LISTING_FIELDS } from "@lib/api/products";
import { sdk } from "@lib/config";
import { getProductLookup } from "@lib/util/product";
import { OptionValueIds } from "@lib/util/product-option-filters";
import { sortProducts } from "@lib/util/sort-products";
import { HttpTypes } from "@medusajs/types";
import { SortOptions } from "@modules/store/components/refinement-list/sort-products";
import { getCollectionByHandle } from "./collections";
import { getAuthHeaders, getCacheOptions } from "./cookies";
import { getRegion, retrieveRegion } from "./regions";

const PRODUCT_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*variants.options,+metadata,+tags,";

type ProductListQueryParams = (HttpTypes.FindParams &
  HttpTypes.StoreProductListParams) & {
  options?: string[];
  option_value_id?: string | string[];
};

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number;
  queryParams?: ProductListQueryParams;
  countryCode?: string;
  regionId?: string;
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number };
  nextPage: number | null;
  queryParams?: ProductListQueryParams;
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required");
  }

  const limit = queryParams?.limit || 12;
  const _pageParam = Math.max(pageParam, 1);
  const offset = _pageParam === 1 ? 0 : (_pageParam - 1) * limit;

  let region: HttpTypes.StoreRegion | undefined | null;

  if (countryCode) {
    region = await getRegion(countryCode);
  } else {
    region = await retrieveRegion(regionId!);
  }

  if (!region) {
    return {
      response: { products: [], count: 0 },
      nextPage: null,
    };
  }

  const headers = {
    ...(await getAuthHeaders()),
  };

  const next = {
    ...(await getCacheOptions("products")),
    revalidate: 60,
  };

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          region_id: region?.id,
          fields: PRODUCT_FIELDS,
          ...queryParams,
        },
        headers,
        next,
        cache: "force-cache",
      },
    )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null;

      return {
        response: {
          products,
          count,
        },
        nextPage: nextPage,
        queryParams,
      };
    });
};

/**
 * This will fetch 100 products to the Next.js cache and sort them based on the sortBy parameter.
 * It will then return the paginated products based on the page and limit parameters.
 */
export const listProductsWithSort = async ({
  page = 0,
  queryParams,
  sortBy = "created_at",
  countryCode,
  optionValueIds,
}: {
  page?: number;
  queryParams?: ProductListQueryParams;
  sortBy?: SortOptions;
  countryCode: string;
  optionValueIds?: OptionValueIds;
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number };
  nextPage: number | null;
  queryParams?: ProductListQueryParams;
}> => {
  const limit = queryParams?.limit || 12;
  const optionFilters = Array.from(
    new Set((optionValueIds || []).filter(Boolean)),
  );

  const {
    response: { products },
  } = await listProducts({
    pageParam: 0,
    queryParams: {
      ...queryParams,
      ...(optionFilters.length ? { option_value_id: optionFilters } : {}),
      limit: 100,
    },
    countryCode,
  });

  const sortedProducts = sortProducts(products, sortBy);

  const pageParam = (page - 1) * limit;

  const filteredCount = products.length;

  const nextPage = filteredCount > pageParam + limit ? pageParam + limit : null;

  const paginatedProducts = sortedProducts.slice(pageParam, pageParam + limit);

  return {
    response: {
      products: paginatedProducts,
      count: filteredCount,
    },
    nextPage,
    queryParams,
  };
};

/** The first products of a collection, for homepage sections. */
export const listCollectionProducts = async (
  collectionHandle: string,
  countryCode: string,
  limit = 4,
): Promise<HttpTypes.StoreProduct[]> => {
  const collection = await getCollectionByHandle(collectionHandle);
  if (!collection) return [];

  const { response } = await listProducts({
    countryCode,
    queryParams: {
      collection_id: [collection.id],
      fields: LISTING_FIELDS,
      limit,
    },
  });
  return response.products;
};

/** Every product of a category or collection, or of the whole store. */
export const listAllProducts = async (
  countryCode: string,
  queryParams?: ProductListQueryParams,
): Promise<HttpTypes.StoreProduct[]> => {
  const products: HttpTypes.StoreProduct[] = [];
  let pageParam: number | null = 1;
  while (pageParam) {
    const page: Awaited<ReturnType<typeof listProducts>> = await listProducts({
      pageParam,
      countryCode,
      queryParams: {
        fields: LISTING_FIELDS,
        order: "id",
        ...queryParams,
        limit: 100,
      },
    });
    products.push(...page.response.products);
    pageParam = page.nextPage;
  }
  return products;
};

/** Finds a product by its handle or ID. */
export const retrieveProduct = async (
  handleOrId: string,
  countryCode: string,
): Promise<HttpTypes.StoreProduct | null> => {
  const { response } = await listProducts({
    countryCode,
    queryParams: {
      ...getProductLookup(handleOrId),
      fields: `${PRODUCT_FIELDS}*categories`,
      limit: 1,
    },
  });
  return response.products[0] ?? null;
};

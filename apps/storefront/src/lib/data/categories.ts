import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";
import { getCacheOptions } from "./cookies";

export const listCategories = async (query?: Record<string, unknown>) => {
  const next = {
    ...(await getCacheOptions("categories")),
    revalidate: 300,
  };

  const limit = query?.limit || 100;

  return sdk.client
    .fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        query: {
          fields:
            "*category_children, *products, *parent_category, *parent_category.parent_category",
          limit,
          ...query,
        },
        next,
        cache: "force-cache",
      },
    )
    .then(({ product_categories }) => product_categories);
};

export const getCategoryByHandle = async (
  handle: string,
): Promise<HttpTypes.StoreProductCategory | undefined> => {
  const next = {
    ...(await getCacheOptions("categories")),
    revalidate: 300,
  };

  return sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      `/store/product-categories`,
      {
        query: {
          fields: "id,name,handle,description",
          handle,
          limit: 1,
        },
        next,
        cache: "force-cache",
      },
    )
    .then(({ product_categories }) => product_categories[0]);
};

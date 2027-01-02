import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";

export const categoriesApi = {
  list: (queryParams?: Record<string, unknown>) =>
    sdk.client.fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        method: "GET",
        query: {
          fields: "id,name,handle,parent_category_id",
          limit: 1000,
          ...queryParams,
        },
      },
    ),
};

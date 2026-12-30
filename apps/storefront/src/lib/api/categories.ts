import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";

export const categoriesApi = {
  list: (queryParams?: Record<string, unknown>) =>
    sdk.client.fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        method: "GET",
        query: {
          fields: "id,name,handle,products.thumbnail",
          limit: 100,
          ...queryParams,
        },
      },
    ),
};

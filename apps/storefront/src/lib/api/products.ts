import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";

// Only what listings need: the default field set is about three times larger.
const LISTING_FIELDS =
  "id,title,handle,subtitle,description,thumbnail,metadata,images.url,variants.id,variants.manage_inventory,variants.allow_backorder,variants.inventory_quantity,variants.options.value,variants.options.option.title,*variants.calculated_price";

const PAGE_SIZE = 100;

export const productsApi = {
  // Loads every matching product. Medusa can't filter or sort products by
  // price or stock, so the shop does that in the browser on the full list.
  listAll: async (queryParams?: Record<string, unknown>) => {
    const products: HttpTypes.StoreProduct[] = [];
    let page: { products: HttpTypes.StoreProduct[]; count: number };
    do {
      page = await productsApi.list({
        fields: LISTING_FIELDS,
        order: "id",
        ...queryParams,
        limit: PAGE_SIZE,
        offset: products.length,
      });
      products.push(...page.products);
    } while (page.products.length > 0 && products.length < page.count);
    return products;
  },

  list: (queryParams?: Record<string, unknown>) =>
    sdk.client.fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          fields:
            "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*variants.options,+metadata,+tags,",
          ...queryParams,
        },
      },
    ),
  retrieve: async (id: string, queryParams?: Record<string, unknown>) => {
    const query = {
      fields:
        "*variants.calculated_price,+variants.inventory_quantity,*variants.images,*variants.options,+metadata,+tags",
      ...queryParams,
    };

    try {
      return await sdk.client
        .fetch<{ product: HttpTypes.StoreProduct }>(`/store/products/${id}`, {
          method: "GET",
          query,
        })
        .then((res) => res.product);
    } catch (error) {
      // Fallback: search by handle
      const res = await sdk.client.fetch<{
        products: HttpTypes.StoreProduct[];
        count: number;
      }>(`/store/products`, {
        method: "GET",
        query: {
          ...query,
          handle: id,
          limit: 1,
        },
      });
      if (res.products && res.products.length > 0) {
        return res.products[0];
      }
      throw error;
    }
  },
};

import "server-only";
import { LISTING_FIELDS } from "@lib/api/products";
import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";
import { listCollectionProducts, listProducts } from "./products";

const LIMIT = 4;

const listSoldProducts = async (
  countryCode: string,
): Promise<HttpTypes.StoreProduct[]> => {
  const { product_ids } = await sdk.client.fetch<{ product_ids: string[] }>(
    "/store/best-sellers",
    {
      query: { limit: LIMIT },
      next: { revalidate: 60, tags: ["products"] },
      cache: "force-cache",
    },
  );
  if (product_ids.length < LIMIT) return [];

  const { response } = await listProducts({
    countryCode,
    queryParams: { id: product_ids, fields: LISTING_FIELDS, limit: LIMIT },
  });
  return product_ids.flatMap(
    (id) => response.products.find((product) => product.id === id) ?? [],
  );
};

/** The most sold products, or the best-sellers collection while too few products have sold. */
export const listBestSellers = async (
  countryCode: string,
): Promise<{ products: HttpTypes.StoreProduct[]; isFromSales: boolean }> => {
  const sold = await listSoldProducts(countryCode).catch((error) => {
    console.error("[Storefront] The sales could not be loaded", error);
    return [];
  });
  if (sold.length === LIMIT) return { products: sold, isFromSales: true };

  return {
    products: await listCollectionProducts("best-sellers", countryCode, LIMIT),
    isFromSales: false,
  };
};

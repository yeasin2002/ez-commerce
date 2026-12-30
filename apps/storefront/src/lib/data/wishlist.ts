"use server";

import { sdk } from "@lib/config";
import { FetchError } from "@medusajs/js-sdk";
import { getAuthHeaders } from "./cookies";

/** Product IDs saved in the account. Null when nobody is signed in. */
type AccountWishlist = string[] | null;

const PATH = "/store/customers/me/wishlist";

const request = async (
  path: string,
  init: { method: "GET" | "POST" | "DELETE"; body?: Record<string, unknown> },
): Promise<AccountWishlist> => {
  const headers = await getAuthHeaders();
  if (!headers.authorization) return null;

  return sdk.client
    .fetch<{ product_ids: string[] }>(path, {
      ...init,
      headers,
      cache: "no-store",
    })
    .then(({ product_ids }) => product_ids)
    .catch((error) => {
      if (error instanceof FetchError && error.status === 401) return null;
      throw error;
    });
};

/** Adds the products saved in the browser to the account and returns the whole list. */
export const syncWishlist = async (browserIds: string[]) =>
  browserIds.length > 0
    ? request(PATH, { method: "POST", body: { product_ids: browserIds } })
    : request(PATH, { method: "GET" });

export const setWishlisted = async (productId: string, isSaved: boolean) =>
  isSaved
    ? request(PATH, { method: "POST", body: { product_ids: [productId] } })
    : request(`${PATH}/${encodeURIComponent(productId)}`, { method: "DELETE" });

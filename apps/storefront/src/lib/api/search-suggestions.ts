import { sdk } from "@lib/config";
import { HttpTypes } from "@medusajs/types";

/** Only these fields of a product are sent, and its variants only have a price. */
export type SearchSuggestion = Pick<
  HttpTypes.StoreProduct,
  "id" | "title" | "handle" | "thumbnail" | "variants"
>;

export const searchSuggestionsApi = {
  list: (q: string, regionId: string, signal?: AbortSignal) =>
    sdk.client.fetch<{ products: SearchSuggestion[] }>(
      "/store/search-suggestions",
      { query: { q, region_id: regionId }, signal },
    ),
};

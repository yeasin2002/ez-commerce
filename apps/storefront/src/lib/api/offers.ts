import { sdk } from "@lib/config";

export type Offer = {
  text: string;
  ends_at: string | null;
  /** The requested products this offer applies to. */
  product_ids: string[];
};

export const offersApi = {
  list: (productIds: string[], regionId: string) =>
    sdk.client.fetch<{ offers: Offer[] }>("/store/offers", {
      query: { product_id: productIds.join(","), region_id: regionId },
    }),
};

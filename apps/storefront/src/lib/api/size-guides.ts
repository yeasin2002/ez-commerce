import { sdk } from "@lib/config";

export type SizeGuide = {
  title: string;
  text: string;
  /** The first row holds the column names */
  rows: string[][];
};

export const sizeGuidesApi = {
  /** Null when the product has no guide. */
  retrieve: (productId: string) =>
    sdk.client
      .fetch<{ size_guide: SizeGuide | null }>("/store/size-guides", {
        query: { product_id: productId },
      })
      .then(({ size_guide }) => size_guide),
};

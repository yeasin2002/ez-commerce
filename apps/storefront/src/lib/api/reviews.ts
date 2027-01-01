import { sdk } from "@lib/config";

export type Review = {
  rating: number;
  title: string | null;
  content: string;
  customer_name: string;
  created_at: string;
};

export type ReviewPage = {
  /** Approved reviews, newest first. */
  reviews: Review[];
  count: number;
  /** Null without reviews. */
  average: number | null;
  /** Number of reviews by stars, 1 to 5. */
  rating_counts: Record<string, number>;
  offset: number;
};

export type Rating = { average: number; count: number };

export const reviewsApi = {
  list: (
    productId: string,
    offset = 0,
    init: {
      next?: { revalidate: number; tags: string[] };
      cache?: RequestCache;
    } = {},
  ) =>
    sdk.client.fetch<ReviewPage>("/store/reviews", {
      query: { product_id: productId, offset },
      ...init,
    }),

  /** Ratings of every reviewed product, by product ID. */
  ratings: () =>
    sdk.client.fetch<{ ratings: Record<string, Rating> }>(
      "/store/reviews/ratings",
    ),
};

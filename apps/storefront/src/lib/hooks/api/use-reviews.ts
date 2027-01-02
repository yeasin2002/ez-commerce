import { reviewsApi, type ReviewPage } from "@lib/api/reviews";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

export const REVIEW_KEYS = {
  all: () => ["reviews"] as const,
  list: (productId: string) => ["reviews", "list", productId] as const,
  ratings: () => ["reviews", "ratings"] as const,
};

/** Approved reviews of a product, starting with the server-rendered page. */
export const useProductReviews = (
  productId: string,
  firstPage: ReviewPage | null,
) =>
  useInfiniteQuery({
    queryKey: REVIEW_KEYS.list(productId),
    queryFn: ({ pageParam }) => reviewsApi.list(productId, pageParam),
    initialPageParam: 0,
    getNextPageParam: ({ offset, reviews, count }: ReviewPage) => {
      const next = offset + reviews.length;
      return reviews.length > 0 && next < count ? next : undefined;
    },
    initialData: firstPage
      ? { pages: [firstPage], pageParams: [0] }
      : undefined,
  });

const ratingsQuery = {
  queryKey: REVIEW_KEYS.ratings(),
  queryFn: () => reviewsApi.ratings().then(({ ratings }) => ratings),
};

/** Ratings of every reviewed product, by product ID. */
export const useRatings = () => useQuery(ratingsQuery);

/** The rating on a product card. All cards of a page share one request. */
export const useRating = (productId: string) =>
  useQuery({
    ...ratingsQuery,
    select: (ratings) => ratings[productId],
  }).data;

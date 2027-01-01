import { getReviewAccess } from "@lib/data/reviews";
import type { ReviewPage } from "@lib/api/reviews";
import { Suspense } from "react";
import { OwnReview } from "./OwnReview";
import { ReviewList } from "./ReviewList";

interface ProductReviewsProps {
  productId: string;
  countryCode: string;
  /** Null when the reviews couldn't be loaded. */
  firstPage: ReviewPage | null;
}

export function ProductReviews({
  productId,
  countryCode,
  firstPage,
}: ProductReviewsProps) {
  return (
    <section
      id="reviews"
      aria-labelledby="reviews-title"
      className="border-t border-hairline-soft py-16"
    >
      <h2
        id="reviews-title"
        className="mb-10 text-center font-display text-4xl uppercase"
      >
        Reviews
      </h2>
      <ReviewList productId={productId} firstPage={firstPage}>
        <Suspense
          fallback={
            <div
              role="status"
              aria-label="Loading your review"
              className="h-20 animate-pulse rounded-2xl bg-cloud"
            />
          }
        >
          <LoadOwnReview productId={productId} countryCode={countryCode} />
        </Suspense>
      </ReviewList>
    </section>
  );
}

async function LoadOwnReview({
  productId,
  countryCode,
}: {
  productId: string;
  countryCode: string;
}) {
  // The product page must still work when this fails
  const access = await getReviewAccess(productId).catch((error) => {
    console.error("[Storefront] The own review could not be loaded", error);
    return null;
  });

  return (
    <OwnReview
      productId={productId}
      countryCode={countryCode}
      access={access}
    />
  );
}

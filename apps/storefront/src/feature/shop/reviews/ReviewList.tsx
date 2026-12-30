"use client";

import { StarRating } from "@/components/shared/star-rating";
import { Button } from "@/components/ui/button";
import { formatOrderDate } from "@/feature/account/order-status";
import type { ReviewPage } from "@lib/api/reviews";
import { useProductReviews } from "@lib/hooks/api/use-reviews";

interface ReviewListProps {
  productId: string;
  firstPage: ReviewPage | null;
  /** The customer's own review, shown below the average. */
  children: React.ReactNode;
}

/** Average rating and the approved reviews. */
export function ReviewList({
  productId,
  firstPage,
  children,
}: ReviewListProps) {
  const {
    data,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useProductReviews(productId, firstPage);
  const reviews = data?.pages.flatMap((page) => page.reviews);

  const renderReviews = () => {
    if (!reviews) {
      return isError ? (
        <div role="alert" className="py-8 text-center">
          <p className="mb-6 text-sm text-mute">
            The reviews could not be loaded.
          </p>
          <Button
            size="lg"
            className="rounded-full bg-ink text-canvas hover:bg-charcoal"
            onClick={() => refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div
          role="status"
          aria-label="Loading reviews"
          className="space-y-4 *:h-24 *:animate-pulse *:rounded-2xl *:bg-cloud"
        >
          <div />
          <div />
        </div>
      );
    }
    if (reviews.length === 0) {
      return (
        <p className="py-8 text-center text-sm text-mute">No reviews yet.</p>
      );
    }
    return (
      <>
        <ul className="divide-y divide-hairline-soft">
          {reviews.map((review, index) => (
            <li key={index} className="space-y-2 py-6 first:pt-0">
              <StarRating rating={review.rating} />
              {review.title && (
                <h3 className="font-sans text-base font-semibold leading-snug wrap-anywhere">
                  {review.title}
                </h3>
              )}
              <p className="whitespace-pre-line text-sm text-charcoal wrap-anywhere">
                {review.content}
              </p>
              <p className="text-xs text-mute">
                {review.customer_name} · {formatOrderDate(review.created_at)}
              </p>
            </li>
          ))}
        </ul>
        {isFetchNextPageError && (
          <p role="alert" className="mb-4 text-center text-xs text-sale">
            More reviews could not be loaded. Please try again.
          </p>
        )}
        {hasNextPage && (
          <div className="text-center">
            <Button
              variant="outline"
              size="lg"
              disabled={isFetchingNextPage}
              className="rounded-full border-hairline px-8"
              onClick={() => fetchNextPage()}
            >
              {isFetchingNextPage ? "Loading..." : "Show more reviews"}
            </Button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[320px_1fr] lg:gap-16">
      <div className="space-y-8">
        {data && <RatingSummary {...data.pages[0]} />}
        {children}
      </div>
      <div>{renderReviews()}</div>
    </div>
  );
}

function RatingSummary({ average, count, rating_counts }: ReviewPage) {
  if (average === null) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <span className="font-display text-5xl leading-none">
          {average.toFixed(1)}
        </span>
        <div className="flex flex-col">
          <StarRating rating={average} />
          <span className="mt-1 text-xs text-mute">
            {count} {count === 1 ? "review" : "reviews"}
          </span>
        </div>
      </div>
      <ul className="space-y-1.5 text-xs">
        {[5, 4, 3, 2, 1].map((stars) => (
          <li key={stars} className="flex items-center gap-3">
            <span className="w-12 shrink-0">
              {stars} {stars === 1 ? "star" : "stars"}
            </span>
            <span
              aria-hidden="true"
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline-soft"
            >
              <span
                className="block h-full rounded-full bg-ink"
                style={{ width: `${(rating_counts[stars] / count) * 100}%` }}
              />
            </span>
            <span className="w-6 text-right text-mute">
              {rating_counts[stars]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

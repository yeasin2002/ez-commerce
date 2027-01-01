import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

const STARS = [1, 2, 3, 4, 5];

/** Shows a rating of 0 to 5, also between two whole stars. */
export function StarRating({
  rating,
  className,
}: {
  rating: number;
  className?: string;
}) {
  const stars = (style: string) =>
    STARS.map((star) => (
      <Star
        key={star}
        aria-hidden="true"
        className={cn("size-4 shrink-0", style, className)}
      />
    ));

  return (
    <span
      role="img"
      aria-label={`Rated ${rating} out of 5`}
      className="relative inline-flex"
    >
      {stars("text-stone")}
      <span
        className="absolute inset-y-0 left-0 flex overflow-hidden"
        style={{ width: `${(rating / 5) * 100}%` }}
      >
        {stars("fill-ink text-ink")}
      </span>
    </span>
  );
}

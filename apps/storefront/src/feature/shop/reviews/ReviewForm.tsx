"use client";

import { CommonInput } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/feature/account/form-message";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { saveReview, type OwnReview } from "@lib/data/reviews";
import { Star } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import * as z from "zod";

const reviewSchema = z.object({
  // Radio buttons have text values
  rating: z.enum(["1", "2", "3", "4", "5"], "Please choose a rating"),
  title: z.string().trim().max(100, "Use at most 100 characters"),
  content: z
    .string()
    .trim()
    .min(1, "Please write your review")
    .max(2000, "Use at most 2,000 characters"),
});

type ReviewFormData = z.infer<typeof reviewSchema>;

interface ReviewFormProps {
  productId: string;
  /** The review to change. Null for a new one. */
  review: OwnReview | null;
  onSaved: () => void;
  onCancel: () => void;
}

export function ReviewForm({
  productId,
  review,
  onSaved,
  onCancel,
}: ReviewFormProps) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ReviewFormData>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: review
        ? (String(review.rating) as ReviewFormData["rating"])
        : undefined,
      title: review?.title ?? "",
      content: review?.content ?? "",
    },
  });
  const rating = Number(useWatch({ control, name: "rating" }) ?? 0);

  const onSubmit = async (data: ReviewFormData) => {
    const message = await saveReview(
      productId,
      { ...data, rating: Number(data.rating) },
      review?.id,
    ).catch(() => "We couldn't reach the store. Please try again.");
    setError(message);
    if (!message) onSaved();
  };

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5"
    >
      <fieldset
        aria-describedby={errors.rating ? "rating-error" : undefined}
        className="space-y-1.5"
      >
        <legend className="text-[11px] font-bold uppercase tracking-wider text-mute">
          Your rating
        </legend>
        <div className="-ml-2 flex">
          {(["1", "2", "3", "4", "5"] as const).map((value) => (
            <label
              key={value}
              className="relative flex size-10 cursor-pointer items-center justify-center rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ink"
            >
              <input
                type="radio"
                value={value}
                className="absolute inset-0 cursor-pointer opacity-0"
                {...register("rating")}
              />
              <span className="sr-only">
                {value} {value === "1" ? "star" : "stars"}
              </span>
              <Star
                aria-hidden="true"
                className={cn(
                  "size-6",
                  Number(value) <= rating ? "fill-ink text-ink" : "text-stone",
                )}
              />
            </label>
          ))}
        </div>
        {errors.rating && (
          <p
            id="rating-error"
            role="alert"
            className="text-[10px] font-semibold text-sale"
          >
            {errors.rating.message}
          </p>
        )}
      </fieldset>

      <CommonInput
        label="Title (optional)"
        id="review-title"
        error={errors.title}
        className="bg-canvas"
        {...register("title")}
      />
      <CommonInput
        label="Your review"
        id="review-content"
        textarea
        error={errors.content}
        className="bg-canvas"
        {...register("content")}
      />
      <p className="text-xs text-mute">
        We check every review before it is published. It is shown with your first
        name and the first letter of your last name.
      </p>

      <FormMessage message={error ? { type: "error", text: error } : null} />

      <div className="flex gap-2">
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="rounded-full bg-ink px-6 text-canvas hover:bg-charcoal"
        >
          {isSubmitting ? "Sending..." : "Send review"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isSubmitting}
          className="rounded-full border-hairline"
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

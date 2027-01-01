"use client";

import { StarRating } from "@/components/shared/star-rating";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/feature/account/form-message";
import { deleteReview, type ReviewAccess } from "@lib/data/reviews";
import { REVIEW_KEYS } from "@lib/hooks/api/use-reviews";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ReviewForm } from "./ReviewForm";

const STATUS_TEXT = {
  pending: "Waiting for approval. Only you can see it until then.",
  approved: "Published.",
  rejected:
    "Not approved, so it isn't shown in the store. You can change it and send it again.",
};

interface OwnReviewProps {
  productId: string;
  countryCode: string;
  /** Null when it couldn't be loaded. */
  access: ReviewAccess | null;
}

/** The customer's own review, a way to write one, or the reason they can't. */
export function OwnReview({ productId, countryCode, access }: OwnReviewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const container = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isRetrying, startRetry] = useTransition();

  const toggleForm = (isOpen: boolean) => {
    setIsEditing(isOpen);
    // The button or form that had the focus is gone
    container.current?.focus();
  };
  const handleChanged = () => {
    toggleForm(false);
    queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.all() });
  };

  const renderContent = () => {
    if (!access) {
      return (
        <div role="alert" className="space-y-4">
          <p>We couldn&apos;t check whether you can review this product.</p>
          <Button
            variant="outline"
            size="lg"
            disabled={isRetrying}
            className="rounded-full border-hairline"
            onClick={() => startRetry(() => router.refresh())}
          >
            Try again
          </Button>
        </div>
      );
    }
    if (access.reason === "signed_out") {
      return (
        <p>
          <Link
            href={`/${countryCode}/login`}
            className="font-semibold underline underline-offset-4"
          >
            Sign in
          </Link>{" "}
          to review a product you bought.
        </p>
      );
    }
    if (access.reason === "not_purchased") {
      return <p>Only customers who bought this product can review it.</p>;
    }
    if (access.reason === "not_delivered") {
      return <p>You can review this product once it has been delivered.</p>;
    }
    const { review } = access;
    if (isEditing) {
      return (
        <ReviewForm
          productId={productId}
          review={review}
          onSaved={handleChanged}
          onCancel={() => toggleForm(false)}
        />
      );
    }
    if (!review) {
      return (
        <div className="space-y-4">
          <p>You bought this product. What do you think of it?</p>
          <Button
            size="lg"
            className="rounded-full bg-ink px-6 text-canvas hover:bg-charcoal"
            onClick={() => toggleForm(true)}
          >
            Write a review
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <h3 className="font-sans text-xs font-semibold uppercase tracking-wide">
          Your review
        </h3>
        <StarRating rating={review.rating} />
        {review.title && (
          <p className="font-semibold wrap-anywhere">{review.title}</p>
        )}
        <p className="whitespace-pre-line wrap-anywhere">{review.content}</p>
        <p role="status" className="text-xs text-mute">
          {STATUS_TEXT[review.status]}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="lg"
            className="rounded-full border-hairline"
            onClick={() => toggleForm(true)}
          >
            Edit
          </Button>
          <DeleteReviewButton reviewId={review.id} onDeleted={handleChanged} />
        </div>
      </div>
    );
  };

  return (
    <div
      ref={container}
      tabIndex={-1}
      className="rounded-2xl bg-cloud p-5 text-sm text-ink outline-none"
    >
      {renderContent()}
    </div>
  );
}

function DeleteReviewButton({
  reviewId,
  onDeleted,
}: {
  reviewId: string;
  onDeleted: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const confirmDelete = (event: React.MouseEvent) => {
    // Keep the dialog open until the backend has answered
    event.preventDefault();
    startDelete(async () => {
      const message = await deleteReview(reviewId).catch(
        () => "We couldn't reach the store. Please try again.",
      );
      setError(message);
      if (message) return;
      setIsOpen(false);
      onDeleted();
    });
  };

  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className="rounded-full border-hairline text-sale"
        onClick={() => {
          setError(null);
          setIsOpen(true);
        }}
      >
        Delete
      </Button>
      <AlertDialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setIsOpen(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your review?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed from the store. You can write a new one later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormMessage
            message={error ? { type: "error", text: error } : null}
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting} className="rounded-full">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={confirmDelete}
              className="rounded-full"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

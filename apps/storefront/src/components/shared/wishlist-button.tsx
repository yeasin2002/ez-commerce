"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWishlistItem } from "@lib/hooks/use-wishlist";
import { Heart } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";

const MESSAGE_DURATION_MS = 5000;

export function WishlistButton({
  productId,
  className,
}: {
  productId: string;
  className?: string;
}) {
  const { isSaved, toggle, isError, reset } = useWishlistItem(productId);

  useEffect(() => {
    if (!isError) return;
    const timer = setTimeout(reset, MESSAGE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isError, reset]);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
        aria-pressed={isSaved}
        onClick={(event) => {
          // Product cards are links
          event.preventDefault();
          toggle();
        }}
        className={cn("rounded-full", className)}
      >
        <Heart className={cn(isSaved && "fill-sale text-sale")} />
      </Button>
      {isError &&
        createPortal(
          <p
            role="alert"
            className="pointer-events-none fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-2xl bg-ink px-5 py-3 text-center text-sm text-canvas shadow-xl ring-1 ring-canvas/20"
          >
            Your wishlist couldn&apos;t be changed. Please try again.
          </p>,
          document.body,
        )}
    </>
  );
}

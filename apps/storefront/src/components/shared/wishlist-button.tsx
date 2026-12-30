"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWishlist } from "@lib/hooks/use-wishlist";
import { Heart } from "lucide-react";

export function WishlistButton({
  productId,
  className,
}: {
  productId: string;
  className?: string;
}) {
  const { ids, toggle } = useWishlist();
  const isSaved = ids.includes(productId);

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={isSaved}
      onClick={(event) => {
        // Product cards are links
        event.preventDefault();
        toggle(productId);
      }}
      className={cn("rounded-full", className)}
    >
      <Heart className={cn(isSaved && "fill-sale text-sale")} />
    </Button>
  );
}

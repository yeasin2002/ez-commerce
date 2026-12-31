"use client";

import { Button } from "@/components/ui/button";
import { ProductCard } from "@/feature/home/ProductCard";
import { ProductGridSkeleton } from "@/feature/home/ProductGrid";
import { useProductsByIds } from "@lib/hooks/api/use-products";
import { useWishlist } from "@lib/hooks/use-wishlist";
import { mapStoreProductToProduct } from "@lib/util/map-product";
import { Heart } from "lucide-react";
import Link from "next/link";
import { use } from "react";

export default function WishlistPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = use(params);
  const wishlist = useWishlist();
  const { ids, isReady, isInAccount } = wishlist;
  const {
    data,
    isError: isProductsError,
    refetch,
  } = useProductsByIds(countryCode, isReady ? ids : []);
  // The previous list stays visible while a removal is loading
  const products = data?.filter((product) => ids.includes(product.id));

  const renderContent = () => {
    if (wishlist.isError || isProductsError) {
      return (
        <div className="py-16 text-center">
          <p className="mb-6 text-sm text-mute">
            Your wishlist could not be loaded.
          </p>
          <Button
            size="lg"
            className="rounded-full"
            onClick={() => (wishlist.isError ? wishlist.refetch() : refetch())}
          >
            Try again
          </Button>
        </div>
      );
    }
    // Saved products may have been removed from the shop since
    if (isReady && (ids.length === 0 || products?.length === 0)) {
      return (
        <EmptyWishlist countryCode={countryCode} isInAccount={isInAccount} />
      );
    }
    if (!products) return <ProductGridSkeleton />;
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={mapStoreProductToProduct(product)}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="container-page py-10 md:py-16">
      <nav className="mb-3 flex justify-center text-[11px] uppercase tracking-[0.18em] text-mute">
        <Link
          href={`/${countryCode}`}
          className="transition-colors hover:text-ink"
        >
          Home
        </Link>
        <span className="mx-2.5 select-none text-stone">•</span>
        <span className="font-medium text-ink">Wishlist</span>
      </nav>
      <h1 className="mb-10 text-center font-display text-4xl uppercase tracking-wider text-ink md:mb-16 md:text-5xl">
        Wishlist
      </h1>
      {renderContent()}
    </div>
  );
}

function EmptyWishlist({
  countryCode,
  isInAccount,
}: {
  countryCode: string;
  isInAccount: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-cloud text-stone">
        <Heart className="h-10 w-10 stroke-[1.25]" />
      </div>
      <h2 className="mb-2 text-lg font-semibold text-ink">
        Your wishlist is empty
      </h2>
      <p className="mb-8 max-w-70 text-xs leading-relaxed text-mute">
        Tap the heart on a product to save it here.{" "}
        {isInAccount
          ? "Your wishlist is kept in your account."
          : "Your wishlist is kept in this browser until you sign in."}
      </p>
      <Button asChild size="lg" className="rounded-full px-10 uppercase">
        <Link href={`/${countryCode}/shop`}>Start Shopping</Link>
      </Button>
    </div>
  );
}

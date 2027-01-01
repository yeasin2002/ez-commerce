"use client";

import notFound from "@/assets/not-found--image.webp";
import { WishlistButton } from "@/components/shared/wishlist-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAddToCart } from "@lib/hooks/api/use-cart";
import { useRating } from "@lib/hooks/api/use-reviews";
import { Loader2, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";

export type Product = {
  id: string;
  handle?: string;
  name: string;
  team: string;
  price: number;
  original?: number;
  calculatedPrice?: string;
  originalPrice?: string;
  discount?: number;
  image: string;
  tag?: string;
  images?: string[];
  description?: string;
  soldCount?: number;
  /** The variant added by Quick Add. Missing when everything is sold out. */
  variantId?: string;
};

interface ProductCardProps {
  product: Product;
  layout?: "grid" | "list";
  /** Loads the image first. Only for cards visible without scrolling. */
  priority?: boolean;
}

export function ProductCard({
  product,
  layout = "grid",
  priority = false,
}: ProductCardProps) {
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";
  const href = `/${countryCode}/shop/${product.handle || product.id}`;

  if (layout === "list") {
    return (
      <Link
        href={href}
        className="group flex w-full flex-row items-center gap-6 border-b border-hairline-soft pb-6"
      >
        <div className="relative aspect-3/4 w-28 shrink-0 overflow-hidden border border-hairline-soft bg-cloud sm:w-36">
          <Badge product={product} />
          <ProductImage
            product={product}
            priority={priority}
            sizes="(max-width: 768px) 30vw, 15vw"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-1.5">
          <div className="flex justify-between gap-2">
            <Team name={product.team} />
            <Rating productId={product.id} />
          </div>
          <h4 className="line-clamp-2 text-sm font-semibold text-ink sm:text-base">
            {product.name}
          </h4>
          <p className="line-clamp-2 hidden text-xs leading-relaxed text-mute sm:block">
            {product.description}
          </p>
          <Price product={product} />
          <QuickAddButton
            variantId={product.variantId}
            countryCode={countryCode}
            className="mt-2.5 h-9 self-start px-5 text-[11px]"
          />
        </div>
      </Link>
    );
  }

  return (
    <Link href={href} className="group flex flex-col">
      <div className="relative aspect-3/4 overflow-hidden bg-cloud">
        <Badge product={product} />
        <WishlistButton
          productId={product.id}
          className="absolute right-3 top-3 z-10 size-9 border-0 bg-canvas/90 text-ink"
        />
        <ProductImage
          product={product}
          priority={priority}
          sizes="(max-width: 768px) 50vw, 25vw"
        />
        <div className="absolute inset-x-3 bottom-3 z-10 translate-y-3 opacity-0 transition-all duration-300 focus-within:translate-y-0 focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100">
          <QuickAddButton
            variantId={product.variantId}
            countryCode={countryCode}
            className="h-10 w-full text-xs"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-1">
        <div className="flex justify-between gap-2">
          <Team name={product.team} />
          <Rating productId={product.id} />
        </div>
        <h4 className="line-clamp-1 text-sm font-medium text-ink">
          {product.name}
        </h4>
        <Price product={product} />
      </div>
    </Link>
  );
}

function ProductImage({
  product,
  priority,
  sizes,
}: {
  product: Product;
  priority: boolean;
  sizes: string;
}) {
  return (
    <Image
      src={product.image || notFound}
      alt={product.name}
      fill
      sizes={sizes}
      priority={priority}
      className="object-cover transition-transform duration-700 group-hover:scale-105"
    />
  );
}

function Badge({ product }: { product: Product }) {
  const label = product.discount ? `${product.discount}% Off` : product.tag;
  if (!label) return null;

  return (
    <span
      className={cn(
        "absolute left-3 top-3 z-10 max-w-[calc(100%-4.5rem)] truncate rounded-pill px-3 py-1 text-[11px] font-semibold uppercase tracking-wider",
        product.discount ? "bg-sale text-canvas" : "bg-canvas text-ink",
      )}
    >
      {label}
    </span>
  );
}

function Team({ name }: { name: string }) {
  return (
    <span className="text-[11px] uppercase tracking-[0.15em] text-mute">
      {name}
    </span>
  );
}

function Rating({ productId }: { productId: string }) {
  const rating = useRating(productId);
  if (!rating) return null;

  return (
    <span className="flex shrink-0 items-center gap-1 text-[11px] text-mute">
      <Star aria-hidden="true" className="size-3 fill-ink text-ink" />
      <span aria-hidden="true">
        {rating.average.toFixed(1)} ({rating.count})
      </span>
      <span className="sr-only">
        Rated {rating.average} out of 5, {rating.count}{" "}
        {rating.count === 1 ? "review" : "reviews"}
      </span>
    </span>
  );
}

function Price({ product }: { product: Product }) {
  const isOnSale = !!product.original && product.original > product.price;

  return (
    <div className="mt-1 flex items-baseline gap-2">
      <span
        className={cn(
          "text-sm font-semibold",
          isOnSale ? "text-sale" : "text-ink",
        )}
      >
        {product.calculatedPrice || "Price unavailable"}
      </span>
      {isOnSale && (
        <span className="text-xs text-mute line-through">
          {product.originalPrice}
        </span>
      )}
    </div>
  );
}

function QuickAddButton({
  variantId,
  countryCode,
  className,
}: {
  variantId?: string;
  countryCode: string;
  className: string;
}) {
  const addToCart = useAddToCart();

  const getLabel = () => {
    if (addToCart.isPending) return <Loader2 className="animate-spin" />;
    if (addToCart.isSuccess) return "Added!";
    if (!variantId) return "Sold Out";
    if (addToCart.isError) return "Couldn't add, retry";
    return "Quick Add";
  };

  return (
    <Button
      type="button"
      disabled={addToCart.isPending || !variantId}
      onClick={(event) => {
        // The card is a link
        event.preventDefault();
        if (variantId) addToCart.mutate({ variantId, countryCode });
      }}
      className={cn(
        "rounded-full bg-ink font-semibold uppercase tracking-wider text-canvas hover:bg-charcoal",
        className,
      )}
    >
      {getLabel()}
    </Button>
  );
}

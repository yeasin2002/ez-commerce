"use client";

import { PersonalisationLine } from "@/components/shared/personalisation-line";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CartLoadError } from "./cart-load-error";
import {
  useCart,
  useCartCurrency,
  useCartQuantity,
} from "@lib/hooks/api/use-cart";
import { convertToLocale } from "@lib/util/money";
import { useParams } from "next/navigation";

const EmptyCartIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-16 h-16 text-stone"
  >
    {/* Basket Handle */}
    <path d="M7 10C7 10 7 4 12 4C17 4 17 10 17 10" />
    {/* Basket Body */}
    <path d="M4 10H20L18.5 20C18.5 21 17.5 21.5 16.5 21.5H7.5C6.5 21.5 5.5 21 5.5 20L4 10Z" />
    {/* Eyes */}
    <circle cx="10" cy="14" r="0.75" fill="currentColor" />
    <circle cx="14" cy="14" r="0.75" fill="currentColor" />
    {/* Sad mouth */}
    <path d="M10.5 18C11 17.2 11.5 17 12 17C12.5 17 13 17.2 13.5 18" />
  </svg>
);

export const ShowCarts = () => {
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";

  const { data: cart, isLoading, isError, refetch } = useCart();
  const { setQuantity, removeItem, isPending, error } = useCartQuantity();

  const items = cart?.items || [];
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = cart?.item_subtotal ?? 0;
  const currencyCode = useCartCurrency();

  const formatCurrency = (amount: number) =>
    convertToLocale({ amount, currency_code: currencyCode });

  const hasLoadError = isError && !cart;
  const isCartEmpty = !isLoading && !hasLoadError && items.length === 0;

  return (
    <Sheet>
      <SheetTrigger
        aria-label={`Shopping cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}`}
        className="relative flex h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-cloud focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
      >
        <ShoppingBag className="h-5 w-5" />
        {totalItems > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-pill bg-ink px-1 text-[10px] font-semibold text-canvas">
            {totalItems}
          </span>
        )}
      </SheetTrigger>

      <SheetContent
        side="right"
        showCloseButton={true}
        className="w-full sm:max-w-110 flex flex-col p-0 bg-canvas border-l border-hairline"
      >
        {/* Header */}
        <SheetHeader className="px-6 py-4 border-b border-hairline-soft flex flex-row items-center justify-between">
          <SheetTitle className="text-lg font-semibold tracking-tight text-ink font-sans">
            Shopping Cart ({totalItems})
          </SheetTitle>
        </SheetHeader>

        {/* Scrollable Container */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          {hasLoadError ? (
            <CartLoadError onRetry={() => refetch()} />
          ) : isCartEmpty ? (
            /* Empty State */
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-6 flex justify-center text-stone">
                <EmptyCartIcon />
              </div>
              <h3 className="text-base font-semibold text-ink mb-2 font-sans">
                Your cart is currently empty!
              </h3>
              <p className="text-xs text-mute max-w-[280px] mb-8 leading-relaxed font-sans">
                You may check out all the available products and buy some in the
                shop.
              </p>

              <SheetTrigger asChild>
                <Button className="bg-ink hover:bg-charcoal text-canvas rounded-pill px-8 py-2.5 text-sm font-semibold tracking-wide cursor-pointer font-sans">
                  Continue Shopping
                </Button>
              </SheetTrigger>
            </div>
          ) : (
            /* Populated State */
            <div className="flex-1 flex flex-col">
              <div className="flex-1 divide-y divide-dashed divide-hairline-soft">
                {items.map((item) => {
                  const thumbnail =
                    item.thumbnail ||
                    item.product?.thumbnail ||
                    "https://images.unsplash.com/photo-1541002442297-50348f9757e5?w=300&q=80";
                  const title = item.product_title || item.title || "Product";
                  const variantTitle =
                    item.variant_title || item.variant?.title;

                  return (
                    <div key={item.id} className="p-6 flex gap-4 bg-canvas">
                      {/* Product Image */}
                      <div className="w-20 h-20 bg-cloud rounded-lg overflow-hidden shrink-0 border border-hairline-soft relative">
                        <Image
                          src={thumbnail}
                          alt={title}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      </div>

                      {/* Product Details */}
                      <div className="flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-[14px] font-semibold text-ink leading-snug font-sans">
                            {title}
                          </h4>

                          {variantTitle && (
                            <div className="text-[11px] text-mute mt-1.5 leading-relaxed font-sans">
                              <span>Variant: {variantTitle}</span>
                            </div>
                          )}
                          <PersonalisationLine
                            item={item}
                            currencyCode={currencyCode}
                            className="text-[11px]"
                          />
                        </div>

                        {/* Quantity and Price Row */}
                        <div className="flex items-center justify-between mt-3">
                          {/* Quantity Selector */}
                          <div className="flex items-center border border-hairline-soft bg-cloud rounded-md overflow-hidden">
                            <button
                              aria-label={`Decrease quantity of ${title}`}
                              onClick={() =>
                                setQuantity(item.id, item.quantity - 1)
                              }
                              disabled={isPending}
                              className="p-1 px-2.5 text-mute hover:text-ink transition-colors text-xs font-semibold cursor-pointer border-0 bg-transparent"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-1 text-xs font-medium text-ink w-6 text-center select-none font-sans">
                              {item.quantity}
                            </span>
                            <button
                              aria-label={`Increase quantity of ${title}`}
                              onClick={() =>
                                setQuantity(item.id, item.quantity + 1)
                              }
                              disabled={isPending}
                              className="p-1 px-2.5 text-mute hover:text-ink transition-colors text-xs font-semibold cursor-pointer border-0 bg-transparent"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Price */}
                          <div className="text-right flex flex-col">
                            <div className="space-x-1.5 font-sans">
                              <span className="text-[14px] font-bold text-sale">
                                {formatCurrency(item.unit_price)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Delete Action */}
                      <div className="flex flex-col items-center justify-start gap-3 shrink-0 pt-0.5">
                        <button
                          onClick={() => removeItem(item.id)}
                          disabled={isPending}
                          className="text-stone hover:text-sale transition-colors cursor-pointer border-0 bg-transparent"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-hairline-soft bg-canvas shrink-0">
            {/* Subtotal & Checkout */}
            <div className="p-6 space-y-4">
              {error && (
                <p role="alert" className="text-xs font-medium text-sale">
                  {error}
                </p>
              )}
              <div className="flex items-center justify-between text-base font-bold text-ink font-sans">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>

              <div className="flex flex-col gap-2.5">
                {/* The header stays mounted, so its links close the drawer */}
                <SheetClose asChild>
                  <Button
                    asChild
                    variant="outline"
                    className="h-12 w-full rounded-full border-ink text-[14px] font-semibold"
                  >
                    <Link href={`/${countryCode}/cart`}>View Cart</Link>
                  </Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button
                    asChild
                    className="h-12 w-full rounded-full bg-ink text-[14px] font-semibold text-canvas hover:bg-charcoal"
                  >
                    <Link href={`/${countryCode}/checkout`}>Checkout</Link>
                  </Button>
                </SheetClose>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

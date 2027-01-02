"use client";

import { WishlistButton } from "@/components/shared/wishlist-button";
import { Button } from "@/components/ui/button";
import { useAddToCart, useCart } from "@lib/hooks/api/use-cart";
import { PRODUCT_KEYS, useLiveProduct } from "@lib/hooks/api/use-products";
import { getProductPrice } from "@lib/util/get-product-price";
import {
  checkPersonalisationText,
  getPersonalisationOffer,
  type PersonalisationText,
} from "@lib/util/personalisation";
import { findVariant, getDefaultOptions } from "@lib/util/product";
import { getAvailableQuantity } from "@lib/util/variant-stock";
import { HttpTypes } from "@medusajs/types";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Minus, Plus } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { NotifyMe } from "./notify-me";
import { PersonalisationFields } from "./personalisation-fields";
import { ShareButton } from "./share-button";
import ShippingAndDeliveryCard from "./shipping-and-delivery.card";
import { SizeGuide } from "./size-guide";

export function SingleProductInfo({
  initialProduct,
  regionId,
}: {
  initialProduct: HttpTypes.StoreProduct;
  regionId?: string;
}) {
  const product = useLiveProduct(initialProduct, regionId);
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";

  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string>
  >(() => getDefaultOptions(product));

  const [quantity, setQuantity] = useState(1);
  const [addedToast, setAddedToast] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const router = useRouter();
  const [isOpeningCheckout, startOpeningCheckout] = useTransition();
  // Set right away, so a fast second click can't add the item twice
  const isAdding = useRef(false);
  const [printedText, setPrintedText] = useState<PersonalisationText | null>(
    null,
  );

  const addToCartMutation = useAddToCart();
  const isBusy = addToCartMutation.isPending || isOpeningCheckout;
  const queryClient = useQueryClient();
  const { data: cart } = useCart();

  // Find active variant matching selected options
  const selectedVariant = findVariant(product, selectedOptions);

  // Units already in the cart count against the stock
  const available = selectedVariant ? getAvailableQuantity(selectedVariant) : 0;
  const inCart = (cart?.items ?? [])
    .filter((item) => item.variant_id === selectedVariant?.id)
    .reduce((sum, item) => sum + item.quantity, 0);
  const remaining = available - inCart;
  const isSoldOut = available === 0;
  const quantityToAdd = Math.min(quantity, Math.max(1, remaining));

  // Retrieve pricing for currently selected variant
  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId: selectedVariant?.id,
  });

  const currencyCode =
    selectedVariant?.calculated_price?.currency_code ?? "";
  const offer = getPersonalisationOffer(product, currencyCode);

  const activePrice = variantPrice || cheapestPrice;
  const currentPriceFormatted = activePrice?.calculated_price;
  const currentPrice = activePrice?.calculated_price_number ?? 0;
  const originalPriceFormatted = activePrice?.original_price;
  const originalPrice = activePrice?.original_price_number;
  const discountPercent = activePrice?.percentage_diff
    ? parseInt(activePrice.percentage_diff)
    : undefined;

  const hasDiscount = originalPrice ? originalPrice > currentPrice : false;

  const addToCart = (onAdded: () => void) => {
    if (isAdding.current || isOpeningCheckout) return;

    if (!selectedVariant?.id) {
      setErrorMessage("Please select a valid variant option");
      return;
    }

    if (quantityToAdd > remaining) {
      setErrorMessage(
        `Only ${available} in stock, and your cart already has ${inCart}.`,
      );
      return;
    }

    if (printedText && !offer) {
      setPrintedText(null);
      setErrorMessage(
        "This product can't be personalised at the moment. You can still add it without.",
      );
      return;
    }
    const personalisation = (offer && printedText) || undefined;
    const textProblem =
      personalisation && checkPersonalisationText(offer!, personalisation);
    if (textProblem) {
      setErrorMessage(textProblem);
      return;
    }

    setErrorMessage(null);
    isAdding.current = true;
    addToCartMutation.mutate(
      {
        variantId: selectedVariant.id,
        quantity: quantityToAdd,
        countryCode,
        personalisation,
      },
      {
        onSuccess: onAdded,
        onError: () => {
          setErrorMessage(
            "Couldn't add this item. The stock may have changed, please try again.",
          );
          queryClient.invalidateQueries({ queryKey: PRODUCT_KEYS.all() });
        },
        onSettled: () => {
          isAdding.current = false;
        },
      },
    );
  };

  const handleAddToCart = () =>
    addToCart(() => {
      setQuantity(1);
      setPrintedText(null);
      setAddedToast(true);
      setTimeout(() => setAddedToast(false), 2500);
    });

  const handleBuyNow = () =>
    addToCart(() => {
      setQuantity(1);
      startOpeningCheckout(() => router.push(`/${countryCode}/checkout`));
    });

  return (
    <div className="flex flex-col gap-6 text-ink">
      {/* Badge & Title */}
      <div>
        {discountPercent ? (
          <span className="inline-flex items-center rounded-pill bg-sale px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-canvas">
            -{discountPercent}%
          </span>
        ) : null}
        <h1 className="mt-3 font-display text-3xl md:text-4xl uppercase tracking-wide leading-tight">
          {product.title}
        </h1>
      </div>

      {/* Pricing */}
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-bold text-sale">
          {currentPriceFormatted || "Price unavailable"}
        </span>
        {hasDiscount ? (
          <span className="text-lg text-mute line-through">
            {originalPriceFormatted}
          </span>
        ) : null}
      </div>

      <ShippingAndDeliveryCard />

      {/* Dynamic Options Selector (Size, Color, etc.) */}
      {product.options?.map((opt) => {
        const selectedValue = selectedOptions[opt.id];
        return (
          <div key={opt.id} className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink">
              {opt.title}: {selectedValue}
            </div>
            <div className="flex flex-wrap gap-2">
              {opt.values?.map((val) => {
                const isSelected = selectedValue === val.value;
                return (
                  <button
                    key={val.id}
                    onClick={() => {
                      setErrorMessage(null);
                      setSelectedOptions((prev) => ({
                        ...prev,
                        [opt.id]: val.value ?? "",
                      }));
                    }}
                    className={`min-w-12 h-10 px-4 rounded-pill text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-ink border-ink text-canvas"
                        : "bg-canvas border-hairline-soft text-ink hover:border-ink"
                    }`}
                  >
                    {val.value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <SizeGuide productId={product.id} />

      {offer && (
        <PersonalisationFields
          offer={offer}
          currencyCode={currencyCode}
          text={printedText}
          onChange={(text) => {
            setErrorMessage(null);
            setPrintedText(text);
          }}
        />
      )}

      {/* Stock Status */}
      <p
        role="status"
        className={`text-xs font-semibold ${
          available >= 5 ? "text-success" : "text-sale"
        }`}
      >
        {!selectedVariant
          ? "This combination is not available"
          : isSoldOut
            ? "Out of Stock"
            : available < 5
              ? `Only ${available} ${available === 1 ? "item" : "items"} left in stock`
              : "In Stock"}
      </p>

      <div className="py-2 border-y border-hairline-soft">
        <ShareButton title={product.title ?? ""} />
      </div>

      {/* Purchase Actions */}
      <div className="space-y-3 mt-2">
        <div className="flex items-center gap-3">
          {/* Quantity Selector */}
          <div className="flex h-12 items-center rounded-pill bg-cloud px-4 border border-hairline-soft">
            <button
              onClick={() => setQuantity(quantityToAdd - 1)}
              disabled={quantityToAdd <= 1 || isBusy}
              className="p-1 text-mute hover:text-ink transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-8 text-center text-sm font-semibold">
              {quantityToAdd}
            </span>
            <button
              onClick={() => setQuantity(quantityToAdd + 1)}
              disabled={quantityToAdd >= remaining || isBusy}
              className="p-1 text-mute hover:text-ink transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Add to Cart */}
          <button
            onClick={handleAddToCart}
            disabled={isBusy || isSoldOut}
            className={`flex-1 h-12 rounded-pill text-xs font-semibold uppercase tracking-wider text-canvas transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              addedToast
                ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                : "bg-ink hover:opacity-90"
            }`}
          >
            {addToCartMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Adding to Cart...</span>
              </>
            ) : addedToast ? (
              <>
                <Check className="h-4 w-4 stroke-[3]" />
                <span>Added to Cart!</span>
              </>
            ) : !selectedVariant ? (
              "Unavailable"
            ) : isSoldOut ? (
              "Sold Out"
            ) : (
              "Add to Cart"
            )}
          </button>

          {/* Wishlist */}
          <WishlistButton
            productId={product.id}
            className="size-12 border-hairline-soft [&_svg]:size-5"
          />
        </div>

        <Button
          variant="outline"
          onClick={handleBuyNow}
          disabled={isBusy || isSoldOut}
          className="h-12 w-full rounded-full border-ink text-xs font-semibold uppercase tracking-wider"
        >
          {isOpeningCheckout ? (
            <>
              <Loader2 className="animate-spin" />
              Opening checkout...
            </>
          ) : (
            "Buy Now"
          )}
        </Button>

        {selectedVariant && isSoldOut && (
          <NotifyMe variantId={selectedVariant.id} />
        )}

        {errorMessage && (
          <p
            role="alert"
            className="text-xs text-sale font-medium animate-in fade-in duration-200"
          >
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}

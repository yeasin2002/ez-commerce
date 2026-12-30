import { HttpTypes } from "@medusajs/types";

/** Units that can be sold. Infinite when stock isn't tracked or backorders are allowed. */
export const getAvailableQuantity = (
  variant: HttpTypes.StoreProductVariant,
): number =>
  !variant.manage_inventory || variant.allow_backorder
    ? Infinity
    : Math.max(0, variant.inventory_quantity ?? 0);

/** The cheapest variant that is in stock, to match the price on the card. */
export const getQuickAddVariant = (product: HttpTypes.StoreProduct) =>
  product.variants
    ?.filter((v) => getAvailableQuantity(v) > 0 && v.calculated_price)
    .sort(
      (a, b) =>
        (a.calculated_price?.calculated_amount ?? 0) -
        (b.calculated_price?.calculated_amount ?? 0),
    )[0];

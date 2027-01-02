import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  retrieveCart,
  addToCart as serverAddToCart,
  updateLineItem as serverUpdateLineItem,
  deleteLineItem as serverDeleteLineItem,
  applyPromotions as serverApplyPromotions,
  addVoucherToCart,
} from "@lib/data/cart";
import { createVoucher } from "@lib/data/loyalty";
import type { Loyalty } from "@lib/api/loyalty";
import type { PersonalisationText } from "@lib/util/personalisation";
import { HttpTypes } from "@medusajs/types";
import { useParams } from "next/navigation";
import { LOYALTY_QUERY_KEY } from "./use-loyalty";
import { useRegions } from "./use-regions";

export const CART_QUERY_KEY = ["cart"] as const;

export const useCart = () => {
  return useQuery<HttpTypes.StoreCart | null>({
    queryKey: CART_QUERY_KEY,
    queryFn: async () => {
      const cart = await retrieveCart();
      // A completed cart is already an order.
      return cart?.completed_at ? null : cart;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
};

// The cart's currency, or the current country's while there is no cart.
export const useCartCurrency = () => {
  const params = useParams();
  const { data: cart } = useCart();
  const { data: regions } = useRegions();

  return (
    cart?.currency_code ??
    regions?.find((region) =>
      region.countries?.some(({ iso_2 }) => iso_2 === params?.countryCode),
    )?.currency_code ??
    ""
  );
};

export const useAddToCart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      variantId,
      quantity = 1,
      countryCode,
      personalisation,
    }: {
      variantId: string;
      quantity?: number;
      countryCode: string;
      personalisation?: PersonalisationText;
    }) => {
      await serverAddToCart({
        variantId,
        quantity,
        countryCode,
        personalisation,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

export const useUpdateLineItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      lineId,
      quantity,
    }: {
      lineId: string;
      quantity: number;
    }) => {
      await serverUpdateLineItem({ lineId, quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

export const useDeleteLineItem = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (lineId: string) => {
      await serverDeleteLineItem(lineId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

/** Changing quantities, shared by the cart page and the cart drawer. */
export const useCartQuantity = () => {
  const update = useUpdateLineItem();
  const remove = useDeleteLineItem();

  const removeItem = (lineId: string) => {
    update.reset();
    remove.mutate(lineId);
  };
  const setQuantity = (lineId: string, quantity: number) => {
    if (quantity <= 0) return removeItem(lineId);
    remove.reset();
    update.mutate({ lineId, quantity });
  };

  let error: string | null = null;
  if (update.isError) {
    error = "Couldn't change the quantity. There may not be enough stock.";
  } else if (remove.isError) {
    error = "Couldn't remove the item. Please try again.";
  }

  return {
    setQuantity,
    removeItem,
    isPending: update.isPending || remove.isPending,
    error,
  };
};

export const useApplyPromotion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (promoCode: string) => {
      // A new code replaces the old ones, but not the vouchers made from points
      const cart = queryClient.getQueryData<HttpTypes.StoreCart | null>(
        CART_QUERY_KEY,
      );
      const loyalty = queryClient.getQueryData<Loyalty | null>(
        LOYALTY_QUERY_KEY,
      );
      const vouchers = (loyalty?.vouchers ?? [])
        .map(({ code }) => code)
        .filter((code) => cart?.promotions?.some((p) => p.code === code));

      const result = await serverApplyPromotions([
        ...new Set([...vouchers, promoCode]),
      ]);
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

/** Puts a voucher in the cart: one the customer has, or a new one for their points. */
export const useCartVoucher = () => {
  const queryClient = useQueryClient();

  return useMutation({
    // Without a connection it fails right away instead of running later
    networkMode: "always",
    mutationFn: async (source: { points: number } | { code: string }) => {
      const unreachable = {
        success: false as const,
        error: "We couldn't reach the store. Please try again.",
      };

      if ("code" in source) {
        const added = await addVoucherToCart(source.code).catch(
          () => unreachable,
        );
        if (!added.success) throw new Error(added.error);
        return;
      }

      const made = await createVoucher(source.points).catch(() => unreachable);
      if (!made.success) throw new Error(made.error);

      const { code } = made.voucher;
      const added = await addVoucherToCart(code).catch(() => unreachable);
      if (!added.success) {
        throw new Error(
          `Your points are now voucher ${code}, but we couldn't add it to this cart. ${added.error} You can still use the voucher later.`,
        );
      }
    },
    // Waits for the new cart and balance, so points can't be swapped twice
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: LOYALTY_QUERY_KEY }),
      ]),
  });
};

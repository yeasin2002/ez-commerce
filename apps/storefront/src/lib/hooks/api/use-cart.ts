import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  retrieveCart,
  addToCart as serverAddToCart,
  updateLineItem as serverUpdateLineItem,
  deleteLineItem as serverDeleteLineItem,
  applyPromotions as serverApplyPromotions,
} from "@lib/data/cart";
import type { PersonalisationText } from "@lib/util/personalisation";
import { HttpTypes } from "@medusajs/types";
import { useParams } from "next/navigation";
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
      const result = await serverApplyPromotions([promoCode]);
      if (!result.success) throw new Error(result.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

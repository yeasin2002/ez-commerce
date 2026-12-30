import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  retrieveCart,
  addToCart as serverAddToCart,
  updateLineItem as serverUpdateLineItem,
  deleteLineItem as serverDeleteLineItem,
  applyPromotions as serverApplyPromotions,
} from "@lib/data/cart";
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
    }: {
      variantId: string;
      quantity?: number;
      countryCode: string;
    }) => {
      await serverAddToCart({ variantId, quantity, countryCode });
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

export const useApplyPromotion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (promoCode: string) => {
      await serverApplyPromotions([promoCode]);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
};

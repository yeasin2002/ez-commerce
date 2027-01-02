import { loyaltyApi, type Loyalty } from "@lib/api/loyalty";
import {
  addReferralCode,
  createVoucher,
  retrieveLoyalty,
} from "@lib/data/loyalty";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const LOYALTY_QUERY_KEY = ["loyalty"] as const;

const UNREACHABLE = "We couldn't reach the store. Please try again.";

/** The rules of the rewards program, for everyone. */
export const useLoyaltyProgram = (enabled = true) =>
  useQuery({
    queryKey: ["loyalty-program"],
    queryFn: () => loyaltyApi.program().then(({ program }) => program),
    enabled,
  });

/** The customer's points and vouchers. Null when nobody is signed in. */
export const useLoyalty = () =>
  useQuery<Loyalty | null>({
    queryKey: LOYALTY_QUERY_KEY,
    queryFn: () => retrieveLoyalty(),
    // Points change outside this browser, and another customer may sign in
    staleTime: 0,
  });

export const useCreateVoucher = () => {
  const queryClient = useQueryClient();

  return useMutation({
    // Without a connection it fails right away instead of running later
    networkMode: "always",
    mutationFn: async (points: number) => {
      const result = await createVoucher(points).catch(() => null);
      if (!result?.success) throw new Error(result?.error ?? UNREACHABLE);
      return result.voucher;
    },
    // Also after an error: the answer may have been lost on the way. Waiting
    // for the new balance keeps the button off until then.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: LOYALTY_QUERY_KEY }),
  });
};

export const useAddReferral = () => {
  const queryClient = useQueryClient();

  return useMutation({
    networkMode: "always",
    mutationFn: async (code: string) => {
      const result = await addReferralCode(code).catch(() => null);
      if (result?.state !== "added") {
        throw new Error(result?.error ?? UNREACHABLE);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: LOYALTY_QUERY_KEY }),
  });
};

import { offersApi } from "@lib/api/offers";
import { useQuery } from "@tanstack/react-query";
import { useRegion } from "./use-regions";

// The most the backend takes at once
const MAX_PRODUCTS = 100;

/** The store's automatic offers on these products. */
export const useOffers = (countryCode: string, productIds: string[]) => {
  const { region } = useRegion(countryCode);
  const ids = [...new Set(productIds)].sort().slice(0, MAX_PRODUCTS);

  return useQuery({
    queryKey: ["offers", ids, region?.id],
    queryFn: () =>
      offersApi.list(ids, region!.id).then(({ offers }) => offers),
    enabled: ids.length > 0 && !!region,
    staleTime: 60 * 1000,
  });
};

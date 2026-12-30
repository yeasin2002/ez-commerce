import { useQuery } from "@tanstack/react-query";
import { regionsApi } from "@lib/api/regions";

const REGION_KEYS = {
  all: () => ["regions"] as const,
};

export const useRegions = () => {
  return useQuery({
    queryKey: REGION_KEYS.all(),
    queryFn: () => regionsApi.list().then((res) => res.regions),
  });
};

/** The region serving a country, falling back to Bangladesh. */
export const useRegion = (countryCode?: string) => {
  const { data: regions, isError } = useRegions();
  const findRegion = (code?: string) =>
    regions?.find((r) =>
      r.countries?.some((c) => c.iso_2?.toLowerCase() === code?.toLowerCase()),
    );

  return {
    region: findRegion(countryCode) || findRegion("bd") || regions?.[0],
    isError,
  };
};

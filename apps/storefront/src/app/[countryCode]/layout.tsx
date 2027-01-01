import { listRegions } from "@lib/data/regions";
import { REGION_KEYS } from "@lib/hooks/api/use-regions";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";

/**
 * Loads the regions once on the server. The country switcher, prices and
 * product queries of every page depend on them.
 */
export default async function CountryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = new QueryClient();
  await queryClient.prefetchQuery({
    queryKey: REGION_KEYS.all(),
    queryFn: () => listRegions(),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {children}
    </HydrationBoundary>
  );
}

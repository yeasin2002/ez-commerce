import { listAllProducts } from "@lib/data/products";
import { getRegion } from "@lib/data/regions";
import { PRODUCT_KEYS } from "@lib/hooks/api/use-products";
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import { Breadcrumbs } from "./Breadcrumbs";
import { ShopContent } from "./ShopContent";
import { ShopSidebar } from "./ShopSidebar";
import type { ShopScope } from "./use-shop-products";

interface ShopListingProps {
  countryCode: string;
  path: string;
  title: string;
  description?: string;
  scope: ShopScope;
}

/**
 * A category or collection page: the shop with one filter fixed. The products
 * are loaded here, so the first HTML already contains them.
 */
export async function ShopListing({
  countryCode,
  path,
  title,
  description,
  scope,
}: ShopListingProps) {
  const { categoryIds, collectionId } = scope;
  const [region, products] = await Promise.all([
    getRegion(countryCode),
    listAllProducts(countryCode, {
      ...(categoryIds ? { category_id: categoryIds } : {}),
      ...(collectionId ? { collection_id: [collectionId] } : {}),
    }),
  ]);
  const queryClient = new QueryClient();
  queryClient.setQueryData(
    PRODUCT_KEYS.list({
      q: "",
      categoryIds,
      collectionId,
      regionId: region?.id,
    }),
    products,
  );

  return (
    <div className="py-8">
      <div className="container-page mb-8 border-b border-hairline-soft pb-4 text-xs text-mute">
        <Breadcrumbs
          items={[
            { name: "Home", path: `/${countryCode}` },
            { name: "Shop", path: `/${countryCode}/shop` },
            { name: title, path: `/${countryCode}${path}` },
          ]}
        />
      </div>

      <div className="container-page mb-10">
        <h1 className="font-display text-4xl uppercase md:text-5xl">{title}</h1>
        {description && (
          <p className="mt-2 max-w-prose text-sm text-mute">{description}</p>
        )}
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <div className="container-page flex flex-col gap-10 pb-16 lg:flex-row">
          <div className="w-full shrink-0 lg:w-64">
            <ShopSidebar countryCode={countryCode} scope={scope} />
          </div>
          <ShopContent countryCode={countryCode} scope={scope} />
        </div>
      </HydrationBoundary>
    </div>
  );
}

import { JsonLd } from "@/components/shared/json-ld";
import { ProductGridSkeleton } from "@/feature/home/ProductGrid";
import { ProductAccordions } from "@/feature/shop/product-accordions";
import { Breadcrumbs } from "@/feature/shop/Breadcrumbs";
import { Offers } from "@/feature/shop/Offers";
import { ProductGallery } from "@/feature/shop/ProductGallery";
import { PromoMarquee } from "@/feature/shop/PromoMarquee";
import { ProductReviews } from "@/feature/shop/reviews/ProductReviews";
import { RecentlyViewed } from "@/feature/shop/RecentlyViewed";
import { RelatedProducts } from "@/feature/shop/RelatedProducts";
import { SingleProductInfo } from "@/feature/shop/single-product-Info";
import { listCategories } from "@lib/data/categories";
import { retrieveProduct } from "@lib/data/products";
import { getRegion } from "@lib/data/regions";
import { listProductReviews } from "@lib/data/reviews";
import { getProductJsonLd } from "@lib/util/json-ld";
import { orEmpty } from "@lib/util/or-empty";
import { getProductImages } from "@lib/util/product";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

interface ProductPageProps {
  params: Promise<{ countryCode: string; id: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { countryCode, id } = await params;
  const product = await retrieveProduct(decodeURIComponent(id), countryCode);
  if (!product) return {};

  return {
    title: product.title,
    description: product.description || undefined,
    // Older links open the same page by product ID
    alternates: { canonical: `/${countryCode}/shop/${product.handle}` },
    openGraph: { images: product.thumbnail ? [product.thumbnail] : [] },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { countryCode, id } = await params;
  const [product, region, categories] = await Promise.all([
    retrieveProduct(decodeURIComponent(id), countryCode),
    getRegion(countryCode),
    orEmpty(listCategories({ fields: "id,name,handle" })),
  ]);
  if (!product) notFound();
  const reviews = await listProductReviews(product.id);

  // Only public categories are listed, a product can be in others as well
  const category = categories.find((c) =>
    product.categories?.some(({ id }) => id === c.id),
  );

  return (
    <div className="py-8">
      <JsonLd data={getProductJsonLd(product, countryCode, reviews)} />
      <div className="container-page mb-8 flex items-center justify-between gap-4 border-b border-hairline-soft pb-4 text-xs text-mute">
        <Breadcrumbs
          items={[
            { name: "Home", path: `/${countryCode}` },
            { name: "Shop", path: `/${countryCode}/shop` },
            ...(category
              ? [
                  {
                    name: category.name,
                    path: `/${countryCode}/categories/${category.handle}`,
                  },
                ]
              : []),
            {
              name: product.title,
              path: `/${countryCode}/shop/${product.handle}`,
            },
          ]}
        />
        <Link
          href={`/${countryCode}/shop`}
          className="flex shrink-0 items-center gap-1 transition-colors hover:text-ink"
        >
          <ChevronLeft className="h-3 w-3" /> Back
        </Link>
      </div>

      <div className="container-page grid grid-cols-1 gap-12 pb-16 lg:grid-cols-2 lg:gap-16">
        <ProductGallery
          images={getProductImages(product)}
          name={product.title}
        />
        <div className="min-w-0">
          <SingleProductInfo initialProduct={product} regionId={region?.id} />
          <Offers
            countryCode={countryCode}
            products={[{ id: product.id, title: product.title }]}
            className="mt-6"
          />
        </div>
        <ProductAccordions product={product} />
      </div>

      <div className="my-8">
        <PromoMarquee />
      </div>

      <div className="container-page mt-12">
        <ProductReviews
          productId={product.id}
          countryCode={countryCode}
          firstPage={reviews}
        />
        <Suspense fallback={<ProductGridSkeleton />}>
          <RelatedProducts
            currentProductId={product.id}
            countryCode={countryCode}
          />
        </Suspense>
        <RecentlyViewed
          currentProductId={product.id}
          countryCode={countryCode}
        />
      </div>
    </div>
  );
}

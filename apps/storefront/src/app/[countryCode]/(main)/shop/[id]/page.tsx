import { ProductGridSkeleton } from "@/feature/home/ProductGrid";
import { ProductAccordions } from "@/feature/shop/product-accordions";
import { ProductGallery } from "@/feature/shop/ProductGallery";
import { PromoMarquee } from "@/feature/shop/PromoMarquee";
import { RelatedProducts } from "@/feature/shop/RelatedProducts";
import { SingleProductInfo } from "@/feature/shop/single-product-Info";
import { BRANDING } from "@/config";
import { retrieveProduct } from "@lib/data/products";
import { getRegion } from "@lib/data/regions";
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
  const product = await retrieveProduct(id, countryCode);
  if (!product) return {};

  return {
    title: `${product.title} | ${BRANDING.title}`,
    description: product.description ?? undefined,
    openGraph: { images: product.thumbnail ? [product.thumbnail] : [] },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { countryCode, id } = await params;
  const [product, region] = await Promise.all([
    retrieveProduct(id, countryCode),
    getRegion(countryCode),
  ]);
  if (!product) notFound();

  const images = product.images?.map(({ url }) => url) ?? [];
  if (images.length === 0 && product.thumbnail) images.push(product.thumbnail);

  return (
    <div className="py-8">
      <div className="container-page mb-8 flex items-center justify-between gap-4 border-b border-hairline-soft pb-4 text-xs text-mute">
        <nav className="flex min-w-0 items-center gap-2">
          <Link
            href={`/${countryCode}`}
            className="transition-colors hover:text-ink"
          >
            Home
          </Link>
          <span>/</span>
          <Link
            href={`/${countryCode}/shop`}
            className="transition-colors hover:text-ink"
          >
            Shop
          </Link>
          <span>/</span>
          <span className="truncate font-medium text-ink">{product.title}</span>
        </nav>
        <Link
          href={`/${countryCode}/shop`}
          className="flex shrink-0 items-center gap-1 transition-colors hover:text-ink"
        >
          <ChevronLeft className="h-3 w-3" /> Back
        </Link>
      </div>

      <div className="container-page grid grid-cols-1 gap-12 pb-16 lg:grid-cols-2 lg:gap-16">
        <ProductGallery images={images} name={product.title} />
        <SingleProductInfo initialProduct={product} regionId={region?.id} />
        <ProductAccordions product={product} />
      </div>

      <div className="my-8">
        <PromoMarquee />
      </div>

      <div className="container-page mt-12">
        <Suspense fallback={<ProductGridSkeleton />}>
          <RelatedProducts
            currentProductId={product.id}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  );
}

import { CategoryStrip } from "@/feature/home/CategoryStrip";
import { EditorialTiles } from "@/feature/home/EditorialTiles";
import { FAQ } from "@/feature/home/FAQ";
import { FeatureBanner } from "@/feature/home/FeatureBanner";
import { Hero } from "@/feature/home/Hero";
import { InstagramGrid } from "@/feature/home/InstagramGrid";
import { Marquee } from "@/feature/home/Marquee";
import { Newsletter } from "@/feature/home/Newsletter";
import { ProductGrid } from "@/feature/home/ProductGrid";
import { ValueProps } from "@/feature/home/ValueProps";
import { listCategories } from "@lib/data/categories";
import { listCollectionProducts } from "@lib/data/products";
import { getStoreContent } from "@lib/data/store-content";
import { orEmpty } from "@lib/util/or-empty";

export default async function HomePage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;
  const [content, categories, bestSellers, newArrivals] = await Promise.all([
    getStoreContent(),
    orEmpty(listCategories({ fields: "id,name,handle,*products" })),
    orEmpty(listCollectionProducts("best-sellers", countryCode)),
    orEmpty(listCollectionProducts("new-arrivals", countryCode)),
  ]);

  return (
    <>
      <Hero countryCode={countryCode} content={content.hero} />
      <ValueProps content={content.value_props} />
      <CategoryStrip countryCode={countryCode} categories={categories} />
      <FeatureBanner
        countryCode={countryCode}
        content={content.feature_banner}
      />
      <ProductGrid
        eyebrow="Trending"
        title="Best Sellers"
        subtitle="This month's most-worn kits."
        products={bestSellers}
        viewAllHref={`/${countryCode}/collections/best-sellers`}
      />
      <EditorialTiles
        countryCode={countryCode}
        content={content.editorial_tiles}
      />
      <Marquee content={content.marquee} />
      <ProductGrid
        eyebrow="Just Landed"
        title="New Arrivals"
        subtitle="Fresh drops, straight from the pitch."
        products={newArrivals}
        viewAllHref={`/${countryCode}/collections/new-arrivals`}
      />
      <InstagramGrid
        content={content.instagram}
        profileUrl={content.store_details.instagram_url}
      />
      <FAQ content={content.faq} />
      <Newsletter />
    </>
  );
}

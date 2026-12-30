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

// One unavailable list must not take down the whole homepage.
const orEmpty = <T,>(list: Promise<T[]>): Promise<T[]> =>
  list.catch((error) => {
    console.error("[Homepage]", error);
    return [];
  });

export default async function HomePage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await params;
  const [categories, bestSellers, newArrivals] = await Promise.all([
    orEmpty(listCategories({ fields: "id,name,handle,products.thumbnail" })),
    orEmpty(listCollectionProducts("best-sellers", countryCode)),
    orEmpty(listCollectionProducts("new-arrivals", countryCode)),
  ]);

  return (
    <>
      <Hero countryCode={countryCode} />
      <ValueProps />
      <CategoryStrip countryCode={countryCode} categories={categories} />
      <FeatureBanner countryCode={countryCode} />
      <ProductGrid
        eyebrow="Trending"
        title="Best Sellers"
        subtitle="This month's most-worn kits."
        products={bestSellers}
        viewAllHref={`/${countryCode}/shop?collection=best-sellers`}
      />
      <EditorialTiles countryCode={countryCode} />
      <Marquee />
      <ProductGrid
        eyebrow="Just Landed"
        title="New Arrivals"
        subtitle="Fresh drops, straight from the pitch."
        products={newArrivals}
        viewAllHref={`/${countryCode}/shop?collection=new-arrivals`}
      />
      <InstagramGrid />
      <FAQ />
      <Newsletter />
    </>
  );
}

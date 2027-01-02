import { BRANDING } from "@/config";
import { ShopListing } from "@/feature/shop/ShopListing";
import { getCategoryByHandle, listCategories } from "@lib/data/categories";
import { getCategoryIds } from "@lib/util/category-tree";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

interface CategoryPageProps {
  params: Promise<{ countryCode: string; handle: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { handle } = await params;
  const category = await getCategoryByHandle(decodeURIComponent(handle));
  if (!category) return {};

  return {
    title: category.name,
    description:
      category.description ||
      `Shop ${category.name} at ${BRANDING.title}. Compare prices, options and availability.`,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { countryCode, handle } = await params;
  const category = await getCategoryByHandle(decodeURIComponent(handle));
  if (!category) notFound();
  const categories = await listCategories({
    fields: "id,parent_category_id",
    limit: 1000,
  });

  return (
    <ShopListing
      countryCode={countryCode}
      path={`/categories/${handle}`}
      title={category.name}
      description={category.description}
      scope={{
        categoryId: category.id,
        categoryIds: getCategoryIds(categories, category.id),
      }}
    />
  );
}

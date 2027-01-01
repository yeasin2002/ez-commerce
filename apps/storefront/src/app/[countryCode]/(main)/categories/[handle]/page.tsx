import { BRANDING } from "@/config";
import { ShopListing } from "@/feature/shop/ShopListing";
import { getCategoryByHandle } from "@lib/data/categories";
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

  return (
    <ShopListing
      countryCode={countryCode}
      path={`/categories/${handle}`}
      title={category.name}
      description={category.description}
      scope={{ categoryId: category.id }}
    />
  );
}

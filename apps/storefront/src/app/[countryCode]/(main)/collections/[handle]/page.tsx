import { BRANDING } from "@/config";
import { ShopListing } from "@/feature/shop/ShopListing";
import { getCollectionByHandle } from "@lib/data/collections";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

interface CollectionPageProps {
  params: Promise<{ countryCode: string; handle: string }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { handle } = await params;
  const collection = await getCollectionByHandle(decodeURIComponent(handle));
  if (!collection) return {};

  return {
    title: collection.title,
    description: `Shop the ${collection.title} collection at ${BRANDING.title}. Compare prices, options and availability.`,
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { countryCode, handle } = await params;
  const collection = await getCollectionByHandle(decodeURIComponent(handle));
  if (!collection) notFound();

  return (
    <ShopListing
      countryCode={countryCode}
      path={`/collections/${handle}`}
      title={collection.title}
      scope={{ collectionId: collection.id }}
    />
  );
}

import { SITE_URL } from "@/config/site";
import { listCategories } from "@lib/data/categories";
import { listCollections } from "@lib/data/collections";
import { listAllProducts } from "@lib/data/products";
import { orEmpty } from "@lib/util/or-empty";
import type { MetadataRoute } from "next";

// Created on request, so the production build doesn't need the backend.
export const dynamic = "force-dynamic";

const COUNTRY = "bd";
const PAGES = [
  "",
  "/shop",
  "/about",
  "/contact",
  "/shipping-policy",
  "/return-policy",
  "/terms-and-conditions",
  "/privacy-policy",
];

const getUrl = (path: string) => `${SITE_URL}/${COUNTRY}${path}`;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, collections, products] = await Promise.all([
    orEmpty(listCategories({ fields: "handle" })),
    orEmpty(listCollections().then((response) => response.collections)),
    orEmpty(listAllProducts(COUNTRY, { fields: "handle,updated_at" })),
  ]);

  return [
    ...PAGES.map((path) => ({ url: getUrl(path) })),
    ...categories.map(({ handle }) => ({
      url: getUrl(`/categories/${encodeURIComponent(handle)}`),
    })),
    ...collections.map(({ handle }) => ({
      url: getUrl(`/collections/${encodeURIComponent(handle)}`),
    })),
    ...products.map(({ handle, updated_at }) => ({
      url: getUrl(`/shop/${encodeURIComponent(handle)}`),
      lastModified: updated_at ?? undefined,
    })),
  ];
}

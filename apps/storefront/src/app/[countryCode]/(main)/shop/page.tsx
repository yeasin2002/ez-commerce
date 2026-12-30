import { ShopContent } from "@/feature/shop/ShopContent";
import { ShopSidebar } from "@/feature/shop/ShopSidebar";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Shop All Products",
  description:
    "Browse every product and filter by category, price and availability.",
};

export default async function ShopPage(props: {
  params: Promise<{ countryCode: string }>;
}) {
  const { countryCode } = await props.params;

  return (
    <div className="py-8">
      {/* Breadcrumbs */}
      <div className="container-page border-b border-hairline-soft pb-4 mb-8 text-xs text-mute">
        <nav className="flex items-center gap-2">
          <Link
            href={`/${countryCode}`}
            className="hover:text-ink transition-colors"
          >
            Home
          </Link>
          <span>/</span>
          <span className="text-ink font-semibold">Shop All</span>
        </nav>
      </div>

      {/* Shop Layout */}
      <div className="container-page flex flex-col lg:flex-row gap-10 pb-16">
        {/* Sidebar Filters */}
        <div className="w-full lg:w-64 shrink-0">
          <ShopSidebar countryCode={countryCode} />
        </div>

        {/* Main Product Area */}
        <ShopContent countryCode={countryCode} />
      </div>
    </div>
  );
}

"use client";

import notFound from "@/assets/not-found--image.webp";
import { useCategories } from "@lib/hooks/api/use-categories";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";

export function CategoryStrip() {
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";

  const { data: categories = [], isLoading } = useCategories();

  if (!isLoading && categories.length === 0) return null;

  return (
    <section className="border-b border-hairline-soft py-16">
      <div className="container-page">
        <div className="mb-10 flex items-end justify-between">
          <div>
            <h2 className="font-display text-4xl md:text-5xl uppercase">
              Top Collections
            </h2>
            <p className="mt-2 text-sm text-mute">
              Browse the moments that defined the game.
            </p>
          </div>
          <Link
            href={`/${countryCode}/shop`}
            className="shrink-0 text-sm font-medium underline underline-offset-4"
          >
            View all
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-4 md:grid-cols-5 md:gap-6">
          {isLoading &&
            [1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="aspect-square animate-pulse rounded-pill bg-cloud"
              />
            ))}
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/${countryCode}/shop?category=${c.handle}`}
              className="group flex flex-col items-center gap-3 text-center"
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-pill bg-cloud ring-1 ring-hairline-soft">
                <Image
                  src={c.products?.find((p) => p.thumbnail)?.thumbnail || notFound}
                  alt={c.name}
                  fill
                  sizes="(max-width: 768px) 33vw, 20vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                />
              </div>
              <span className="text-xs font-medium uppercase tracking-wide text-ink">
                {c.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

import type { StoreContent } from "@/config";
import { contentLink } from "@lib/util/content-link";
import Image from "next/image";
import Link from "next/link";

export function EditorialTiles({
  countryCode,
  content,
}: {
  countryCode: string;
  content: StoreContent["editorial_tiles"];
}) {
  return (
    <section className="py-8">
      <div className="container-page grid gap-4 md:grid-cols-3 md:gap-6">
        {content.items.map((t, i) => (
          <Link
            key={i}
            {...contentLink(t.link, countryCode)}
            className="group relative aspect-[3/4] overflow-hidden bg-ink"
          >
            <Image
              src={t.image}
              alt={t.title}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="absolute inset-0 h-full w-full object-cover opacity-90 transition-all duration-700 group-hover:scale-105 group-hover:opacity-100"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 text-canvas">
              <span className="text-xs uppercase tracking-[0.3em] text-canvas/70">
                {t.caption}
              </span>
              <h3 className="mt-2 font-display text-3xl md:text-4xl uppercase leading-none">
                {t.title}
              </h3>
              <span className="mt-4 inline-flex h-10 items-center rounded-pill bg-canvas px-5 text-xs font-semibold uppercase tracking-wider text-ink">
                Shop Now
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

import type { StoreContent } from "@/config";
import { contentLink } from "@lib/util/content-link";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function FeatureBanner({
  countryCode,
  content,
}: {
  countryCode: string;
  content: StoreContent["feature_banner"];
}) {
  return (
    <section className="py-16">
      <div className="container-page grid gap-6 md:grid-cols-[1fr_1.3fr]">
        <div className="relative aspect-[4/5] overflow-hidden md:aspect-auto">
          <Image
            src={content.image}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 45vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-b from-black/10 to-black/65" />
          <div className="absolute inset-0 flex flex-col justify-end p-8 text-canvas">
            <span className="text-xs uppercase tracking-[0.3em] text-canvas/70">
              {content.image_eyebrow}
            </span>
            <h3 className="mt-2 font-display text-5xl md:text-6xl uppercase leading-none whitespace-pre-line">
              {content.image_title}
            </h3>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 bg-cloud p-8 md:p-12">
          <div>
            <span className="text-xs uppercase tracking-[0.3em] text-mute">
              {content.eyebrow}
            </span>
            <h3 className="mt-3 font-display text-5xl md:text-7xl uppercase leading-[0.9]">
              {content.title}
            </h3>
            <p className="mt-6 max-w-md text-base text-charcoal">
              {content.text}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              {...contentLink(content.button_link, countryCode)}
              className="inline-flex h-12 items-center gap-2 rounded-pill bg-ink px-6 text-sm font-medium text-canvas transition-opacity hover:opacity-90"
            >
              {content.button_label} <ArrowRight className="h-4 w-4" />
            </Link>
            {content.second_button_label && (
              <Link
                {...contentLink(content.second_button_link, countryCode)}
                className="inline-flex h-12 items-center rounded-pill border border-ink px-6 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-canvas"
              >
                {content.second_button_label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

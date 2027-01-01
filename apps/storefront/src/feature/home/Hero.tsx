import heroImage from "@/assets/hero-banner-3.png";
import type { StoreContent } from "@/config";
import { contentLink } from "@lib/util/content-link";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function Hero({
  countryCode,
  content,
}: {
  countryCode: string;
  content: StoreContent["hero"];
}) {
  return (
    <section className="relative overflow-hidden bg-ink text-canvas">
      <Image
        src={content.image || heroImage}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-linear-to-b from-black/15 via-black/55 via-60% to-black/85" />
      <div className="container-page relative flex min-h-[70vh] md:min-h-[85vh] flex-col justify-end pb-16 md:pb-24">
        <div className="max-w-2xl">
          {content.eyebrow && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-pill bg-canvas/10 backdrop-blur px-4 py-1.5 text-xs uppercase tracking-[0.25em] ring-1 ring-canvas/30">
              <span className="h-1.5 w-1.5 rounded-pill bg-sale" />{" "}
              {content.eyebrow}
            </p>
          )}
          <h1 className="font-display text-[clamp(3rem,10vw,8rem)] leading-[0.85] uppercase break-words">
            {content.title}
            {content.title_accent && (
              <>
                <br />
                <span className="italic font-light">
                  {content.title_accent}
                </span>
              </>
            )}
          </h1>
          <p className="mt-6 max-w-md text-base text-canvas/80">
            {content.text}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              {...contentLink(content.button_link, countryCode)}
              className="inline-flex h-12 items-center gap-2 rounded-pill bg-canvas px-7 text-sm font-medium text-ink transition-transform hover:scale-[1.02]"
            >
              {content.button_label} <ArrowRight className="h-4 w-4" />
            </Link>
            {content.second_button_label && (
              <Link
                {...contentLink(content.second_button_link, countryCode)}
                className="inline-flex h-12 items-center rounded-pill border border-canvas/40 px-7 text-sm font-medium text-canvas transition-colors hover:bg-canvas/10"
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

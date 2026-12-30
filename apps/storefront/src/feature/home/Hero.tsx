import heroImage from "@/assets/hero-banner-3.png";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function Hero({ countryCode }: { countryCode: string }) {
  return (
    <section className="relative overflow-hidden bg-ink text-canvas">
      <Image
        src={heroImage}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-linear-to-b from-black/15 via-black/55 via-60% to-black/85" />
      <div className="container-page relative flex min-h-[70vh] md:min-h-[85vh] flex-col justify-end pb-16 md:pb-24">
        <div className="max-w-2xl">
          <p className="mb-4 inline-flex items-center gap-2 rounded-pill bg-canvas/10 backdrop-blur px-4 py-1.5 text-xs uppercase tracking-[0.25em] ring-1 ring-canvas/30">
            <span className="h-1.5 w-1.5 rounded-pill bg-sale" /> New Season
            Drop
          </p>
          <h1 className="font-display text-[clamp(3rem,10vw,8rem)] leading-[0.85] uppercase">
            Wear the
            <br />
            <span className="italic font-light">glory.</span>
          </h1>
          <p className="mt-6 max-w-md text-base text-canvas/80">
            Authentic kits, iconic silhouettes, and limited drops from the clubs
            that made the game. Every stitch, every crest — the way it should
            be.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={`/${countryCode}/shop?collection=new-arrivals`}
              className="inline-flex h-12 items-center gap-2 rounded-pill bg-canvas px-7 text-sm font-medium text-ink transition-transform hover:scale-[1.02]"
            >
              Shop New Arrivals <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={`/${countryCode}/shop`}
              className="inline-flex h-12 items-center rounded-pill border border-canvas/40 px-7 text-sm font-medium text-canvas transition-colors hover:bg-canvas/10"
            >
              Explore Collections
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

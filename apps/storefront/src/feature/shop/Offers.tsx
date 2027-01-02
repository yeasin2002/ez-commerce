"use client";

import { cn } from "@/lib/utils";
import { useOffers } from "@lib/hooks/api/use-offers";
import { Tag } from "lucide-react";

interface OffersProps {
  countryCode: string;
  /** The product of this page, or every product in the cart. */
  products: { id: string; title: string }[];
  className?: string;
}

/** Explains the store's automatic offers. Shows nothing without any. */
export function Offers({ countryCode, products, className }: OffersProps) {
  const titles = new Map(products.map(({ id, title }) => [id, title]));
  const { data: offers = [] } = useOffers(countryCode, [...titles.keys()]);
  if (offers.length === 0) return null;

  return (
    <section
      aria-label="Offers"
      className={cn("rounded-xl border border-hairline-soft p-4", className)}
    >
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink">
        Offers
      </h2>
      <ul className="mt-3 space-y-3">
        {offers.map((offer) => (
          <li
            key={`${offer.text}${offer.ends_at}`}
            className="flex items-start gap-2 text-sm text-ink"
          >
            <Tag aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-medium">{offer.text}</p>
              {/* In a cart, an offer may be about some of the products only */}
              {offer.product_ids.length < titles.size && (
                <p className="text-xs text-mute">
                  On {offer.product_ids.map((id) => titles.get(id)).join(", ")}
                </p>
              )}
              {offer.ends_at && (
                <p className="text-xs text-mute">
                  Ends{" "}
                  {new Date(offer.ends_at).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "long",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-mute">
        Taken off in your cart automatically. No code needed.
      </p>
    </section>
  );
}

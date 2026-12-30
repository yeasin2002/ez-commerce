"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";

const FAQS = [
  {
    q: "Are the kits officially licensed?",
    a: "Yes. Every jersey ships direct from official brand distributors — Nike, adidas, Puma, and Castore — with authentic tagging and hologram verification.",
  },
  {
    q: "How long does shipping take?",
    a: "Inside Dhaka: 24–48 hours, or the same day for orders placed before 1:00 PM. Elsewhere in Bangladesh: 2–4 days.",
  },
  {
    q: "How do I find my size?",
    a: "Kits fit true to size; go up one for a looser fit. Not sure? Message our team before you order.",
  },
  {
    q: "What's your return policy?",
    a: "30 days for unworn, unwashed kits with their tags on.",
  },
  {
    q: "Do you restock sold-out kits?",
    a: "Popular kits restock every 2–3 weeks. Save them to your wishlist to find them again quickly.",
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="border-t border-hairline-soft py-20">
      <div className="container-page grid gap-12 md:grid-cols-[1fr_2fr]">
        <div>
          <span className="text-xs uppercase tracking-[0.3em] text-mute">
            Support
          </span>
          <h2 className="mt-2 font-display text-4xl md:text-5xl uppercase">
            FAQ
          </h2>
          <p className="mt-4 text-sm text-mute max-w-xs">
            Everything you need to know before you check out. Still stuck?
            Message our team — we usually reply within an hour.
          </p>
        </div>

        <div>
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="border-b border-hairline-soft">
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 py-6 text-left"
                >
                  <span className="text-base md:text-lg font-medium text-ink">
                    {f.q}
                  </span>
                  {isOpen ? (
                    <Minus className="h-5 w-5 shrink-0" />
                  ) : (
                    <Plus className="h-5 w-5 shrink-0" />
                  )}
                </button>
                <div
                  className={`grid transition-all duration-300 ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100 pb-6"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <p className="overflow-hidden text-sm text-charcoal leading-relaxed max-w-2xl">
                    {f.a}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

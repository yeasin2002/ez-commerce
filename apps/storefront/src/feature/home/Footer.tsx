"use client";

import { BRANDING, SOCIAL_CONTACT } from "@/config";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RegionSwitcher } from "./RegionSwitcher";

const COLS = [
  {
    title: "Shop",
    links: [
      { label: "New Arrivals", to: "/shop?collection=new-arrivals" },
      { label: "Best Sellers", to: "/shop?collection=best-sellers" },
      { label: "National Teams", to: "/shop?category=national-teams" },
      { label: "Club Kits", to: "/shop?category=club-jerseys" },
      { label: "Retro", to: "/shop?category=retro-classics" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Contact", to: "/contact" },
      { label: "Track Order", to: "/account/orders" },
    ],
  },
];

export function Footer() {
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";

  return (
    <footer className="border-t border-hairline-soft bg-canvas pt-16">
      <div className="container-page">
        <div className="grid gap-12 md:grid-cols-[1.5fr_repeat(2,1fr)]">
          <div>
            <Image
              width={200}
              height={200}
              src={BRANDING.logo}
              alt={BRANDING.title}
              priority
            />
            {/* <span className="font-display text-3xl tracking-wider">
              FOOTY<span className="text-mute">STYLE</span>HUB
            </span> */}
            <p className="mt-4 max-w-xs text-sm text-mute">
              {BRANDING.description}
            </p>
            <div className="mt-6 flex gap-2">
              {SOCIAL_CONTACT.map((contact, i) => (
                <a
                  key={i}
                  href={contact.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={contact.name}
                  className="flex h-10 w-10 items-center justify-center rounded-pill bg-cloud text-ink transition-colors hover:bg-ink hover:text-canvas"
                >
                  <contact.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {COLS.map((col) => (
            <div key={col.title}>
              <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-ink">
                {col.title}
              </h4>
              <ul className="space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={`/${countryCode}${l.to}`}
                      className="text-sm text-mute transition-colors hover:text-ink"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-hairline-soft py-8 md:flex-row md:items-center">
          <p className="text-xs text-mute">
            © {new Date().getFullYear()} {BRANDING.title}. All rights reserved.
          </p>
          <RegionSwitcher />
        </div>
      </div>
    </footer>
  );
}

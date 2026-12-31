"use client";

import { BRANDING, SOCIAL_CONTACT, type StoreContent } from "@/config";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RegionSwitcher } from "./RegionSwitcher";

const COLS = [
  {
    title: "Shop",
    links: [
      { label: "New Arrivals", to: "/collections/new-arrivals" },
      { label: "Best Sellers", to: "/collections/best-sellers" },
      { label: "National Teams", to: "/categories/national-teams" },
      { label: "Club Kits", to: "/categories/club-jerseys" },
      { label: "Retro", to: "/categories/retro-classics" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "Contact", to: "/contact" },
      { label: "Track Order", to: "/track-order" },
      { label: "Shipping Policy", to: "/shipping-policy" },
      { label: "Return Policy", to: "/return-policy" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", to: "/about" },
      { label: "Terms and Conditions", to: "/terms-and-conditions" },
      { label: "Privacy Policy", to: "/privacy-policy" },
    ],
  },
];

export function Footer({
  details,
}: {
  details: StoreContent["store_details"];
}) {
  const params = useParams();
  const countryCode = (params?.countryCode as string) || "bd";
  const profiles = SOCIAL_CONTACT.filter(({ field }) => details[field]);

  return (
    <footer className="border-t border-hairline-soft bg-canvas pt-16">
      <div className="container-page">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-[1.5fr_repeat(3,1fr)] md:gap-x-12">
          <div className="col-span-2 md:col-span-1">
            <Image
              width={200}
              height={200}
              src={BRANDING.logo}
              alt={BRANDING.title}
            />
            <p className="mt-4 max-w-xs text-sm text-mute">
              {BRANDING.description}
            </p>
            {profiles.length > 0 && (
              <div className="mt-6 flex gap-2">
                {profiles.map((contact) => (
                  <a
                    key={contact.field}
                    href={details[contact.field]}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={contact.name}
                    className="flex h-10 w-10 items-center justify-center rounded-pill bg-cloud text-ink transition-colors hover:bg-ink hover:text-canvas"
                  >
                    <contact.icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {COLS.map((col) => (
            <div key={col.title}>
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-ink">
                {col.title}
              </h2>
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

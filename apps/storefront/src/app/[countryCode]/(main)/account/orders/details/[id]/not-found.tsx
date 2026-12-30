"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function OrderNotFound() {
  const { countryCode } = useParams<{ countryCode: string }>();

  return (
    <div className="border border-hairline-soft rounded-xl p-10 flex flex-col items-center text-center gap-3">
      <h1 className="text-2xl font-display uppercase tracking-wider text-ink">
        Order not found
      </h1>
      <p className="text-xs text-mute font-sans">
        We couldn&apos;t find this order in your account.
      </p>
      <Button
        asChild
        className="mt-2 rounded-full bg-ink hover:bg-charcoal text-canvas px-6 text-xs font-semibold uppercase tracking-wider border-none h-11 font-sans"
      >
        <Link href={`/${countryCode}/account/orders`}>Back to orders</Link>
      </Button>
    </div>
  );
}

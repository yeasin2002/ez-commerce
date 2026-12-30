"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useParams } from "next/navigation";

export function ShopNotFound({ title }: { title: string }) {
  const { countryCode } = useParams();

  return (
    <div className="container-page py-24 text-center">
      <h1 className="mb-2 font-display text-xl font-bold uppercase tracking-wider">
        {title}
      </h1>
      <p className="mb-6 text-xs text-mute">
        It may have been removed, or the link may be wrong.
      </p>
      <Button asChild size="lg" className="rounded-full px-6 uppercase">
        <Link href={`/${countryCode}/shop`}>Back to Shop</Link>
      </Button>
    </div>
  );
}

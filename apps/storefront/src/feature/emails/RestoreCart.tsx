"use client";

import { Button } from "@/components/ui/button";
import { restoreCart } from "@lib/data/restore-cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Mail scanners open links, so nothing changes until someone presses the button. */
export function RestoreCart({
  token,
  countryCode,
}: {
  token: string;
  countryCode: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const cartPath = `/${countryCode}/cart`;

  const handleClick = () =>
    startTransition(async () => {
      const result = await restoreCart(token, countryCode).catch(() => ({
        error: "We couldn't reach the store. Please try again.",
      }));
      if (result.error !== null) {
        setError(result.error);
        return;
      }
      setError(null);
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      setNotes(result.notes);
      if (!result.notes.length) router.push(cartPath);
    });

  if (notes.length > 0) {
    return (
      <div role="status" className="space-y-4 text-sm">
        <ul className="space-y-1">
          {notes.map((note, index) => (
            <li key={index} className="wrap-break-word">
              {note}
            </li>
          ))}
        </ul>
        <Button asChild className="h-11 rounded-full px-8 text-xs">
          <Link href={cartPath}>Go to cart</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">
        We put the products you left behind in your cart, at today&apos;s
        prices. Products that are already in it stay.
      </p>
      {error && (
        <p role="alert" className="text-sm text-sale">
          {error}
        </p>
      )}
      <Button
        onClick={handleClick}
        disabled={isPending}
        className="h-11 rounded-full px-8 text-xs uppercase tracking-wider"
      >
        {isPending ? "Adding..." : "Restore my cart"}
      </Button>
    </>
  );
}

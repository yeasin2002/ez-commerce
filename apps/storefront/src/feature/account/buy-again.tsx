"use client";

import { Button } from "@/components/ui/button";
import { buyAgain } from "@/lib/data/cart";
import { CART_QUERY_KEY } from "@lib/hooks/api/use-cart";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface BuyAgainProps {
  orderId: string;
  countryCode: string;
}

/** Opens the cart when everything was added, and otherwise says what was left out. */
export function BuyAgain({ orderId, countryCode }: BuyAgainProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const [notes, setNotes] = useState<string[]>([]);
  const [hasAdded, setHasAdded] = useState(false);
  const cartPath = `/${countryCode}/cart`;

  const handleClick = () =>
    startTransition(async () => {
      const result = await buyAgain(orderId, countryCode).catch(() => ({
        error: "We couldn't reach the store. Please try again.",
      }));
      if (result.error !== null) {
        setNotes([result.error]);
        setHasAdded(false);
        return;
      }
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      setNotes(result.notes);
      setHasAdded(result.added > 0);
      if (!result.notes.length) router.push(cartPath);
    });

  return (
    <section
      aria-label="Buy again"
      className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-6 space-y-4 text-xs text-ink/80 dark:text-canvas/80 font-sans leading-relaxed"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>Put these items in your cart again, at today&apos;s prices.</p>
        <Button
          onClick={handleClick}
          disabled={isPending}
          className="h-10 rounded-full px-5 text-xs font-semibold"
        >
          {isPending ? "Adding..." : "Buy again"}
        </Button>
      </div>
      <div role="status" className="space-y-3 empty:hidden">
        {notes.length > 0 && (
          <>
            {hasAdded && <p>We added what we could to your cart.</p>}
            <ul className="list-disc space-y-1 pl-4">
              {notes.map((note, index) => (
                <li key={index} className="wrap-break-word">
                  {note}
                </li>
              ))}
            </ul>
            {hasAdded && (
              <Button
                asChild
                variant="outline"
                className="h-10 rounded-full px-5 text-xs font-semibold"
              >
                <Link href={cartPath}>Go to cart</Link>
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

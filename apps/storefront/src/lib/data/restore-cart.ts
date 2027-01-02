"use server";

import { sdk } from "@lib/config";
import {
  formatPersonalisation,
  getPersonalisation,
  type PersonalisationText,
} from "@lib/util/personalisation";
import { FetchError } from "@medusajs/js-sdk";
import { addToCart, retrieveCart } from "./cart";

type RestoredItem = {
  variant_id: string;
  quantity: number;
  title: string;
  personalisation: PersonalisationText | null;
};

/** The same product with another printed text is another line. */
const getLineKey = (
  variantId: string | null | undefined,
  text: PersonalisationText | null | undefined,
) => `${variantId}:${text ? formatPersonalisation(text) : ""}`;

/**
 * Adds the products of a cart reminder to the cart of this browser. That cart is never replaced,
 * because the link may be opened by someone else or after starting a new cart.
 * @returns A sentence for everything that was left out.
 */
export async function restoreCart(
  token: string,
  countryCode: string,
): Promise<{ notes: string[]; error: null } | { error: string }> {
  try {
    const [{ items }, cart] = await Promise.all([
      sdk.client.fetch<{ items: RestoredItem[] }>(
        "/store/cart-reminders/restore",
        { method: "POST", body: { token }, cache: "no-store" },
      ),
      retrieveCart(),
    ]);
    // Opening the link twice must not double the products
    const inCart = new Set(
      ((!cart?.completed_at && cart?.items) || []).map((item) =>
        getLineKey(item.variant_id, getPersonalisation(item)),
      ),
    );

    const notes: string[] = [];
    for (const { variant_id, quantity, title, personalisation } of items) {
      if (inCart.has(getLineKey(variant_id, personalisation))) continue;
      try {
        await addToCart({
          variantId: variant_id,
          quantity,
          countryCode,
          personalisation: personalisation ?? undefined,
        });
      } catch (error) {
        console.error("[Restore cart]", error);
        notes.push(
          `We couldn't add ${title}. There may not be enough in stock.`,
        );
      }
    }
    return { notes, error: null };
  } catch (error) {
    if (error instanceof FetchError && [400, 404].includes(error.status ?? 0)) {
      return {
        error:
          "This cart is no longer available. You may have ordered it already.",
      };
    }
    console.error("[Restore cart]", error);
    return { error: "We couldn't reach the store. Please try again." };
  }
}

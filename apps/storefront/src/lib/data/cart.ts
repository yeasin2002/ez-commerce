"use server";

import { sdk } from "@lib/config";
import {
  checkoutSchema,
  toMedusaAddress,
  type AddressForm,
  type CheckoutForm,
} from "@/feature/checkout/schema";
import { getCheckoutStep, getSelectedProvider } from "@/feature/checkout/steps";
import medusaError from "@lib/util/medusa-error";
import { isOnlinePayment, PAYMENT_LABELS } from "@lib/util/payment";
import {
  formatPersonalisation,
  getPersonalisation,
  type PersonalisationText,
} from "@lib/util/personalisation";
import { getAvailableQuantity } from "@lib/util/variant-stock";
import { FetchError } from "@medusajs/js-sdk";
import { HttpTypes } from "@medusajs/types";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeAuthToken,
  removeCartId,
  setCartId,
} from "./cookies";
import { retrieveCustomer } from "./customer";
import { listCartShippingMethods } from "./fulfillment";
import { getRegion } from "./regions";
import { getLocale } from "./locale-actions";
import { retrieveOwnOrder } from "./orders";

// Checkout actions return errors instead of throwing, because Next.js hides the
// message of a thrown server action error in production.
export type CheckoutResult =
  { success: true; warning?: string } | { success: false; error: string };

// The API returns the cart's customer, but the SDK type leaves it out.
type CartWithCustomer = HttpTypes.StoreCart & {
  customer?: { has_account?: boolean } | null;
};

const CART_MISSING =
  "Your cart is no longer available. Please reload the page.";

const failure = (error: unknown): { success: false; error: string } => {
  console.error("[Checkout]", error);
  return {
    success: false,
    error:
      error instanceof FetchError && error.message
        ? error.message
        : "We couldn't reach the store. Please try again.",
  };
};

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId());
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, +customer.has_account";

  if (!id) {
    return null;
  }

  const headers = {
    ...(await getAuthHeaders()),
  };

  return await sdk.client
    .fetch<{ cart: CartWithCustomer }>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      cache: "no-store",
    })
    .then(({ cart }) => cart)
    .catch((error) => {
      // Only a missing cart counts as "no cart". Treating an outage the same way
      // would replace the customer's cart with a new one.
      if (error instanceof FetchError && error.status === 404) return null;
      throw error;
    });
}

// Without an address, Medusa keeps the delivery method of the previous region.
// Setting the new country makes it drop a method that isn't offered there.
const toRegionUpdate = (regionId: string, countryCode: string) => ({
  region_id: regionId,
  shipping_address: { country_code: countryCode },
});

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let cart = await retrieveCart(undefined, "id,region_id,completed_at");

  const headers = {
    ...(await getAuthHeaders()),
  };

  if (!cart || cart.completed_at) {
    const locale = await getLocale();
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers,
    );
    cart = cartResp.cart;

    await setCartId(cart.id);

    const cartCacheTag = await getCacheTag("carts");
    updateTag(cartCacheTag);
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(
      cart.id,
      toRegionUpdate(region.id, countryCode),
      {},
      headers,
    );
    const cartCacheTag = await getCacheTag("carts");
    updateTag(cartCacheTag);
  }

  return cart;
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error(
      "No existing cart found, please create one before updating",
    );
  }

  const headers = {
    ...(await getAuthHeaders()),
  };

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts");
      updateTag(cartCacheTag);

      const fulfillmentCacheTag = await getCacheTag("fulfillment");
      updateTag(fulfillmentCacheTag);

      return cart;
    })
    .catch(medusaError);
}

/** Adds text to print through our own route, which checks it and adds its price. */
const addPersonalisedItem = (
  cartId: string,
  variantId: string,
  quantity: number,
  { name, number }: PersonalisationText,
  headers: Record<string, string>,
) =>
  sdk.client.fetch(`/store/carts/${cartId}/personalised-items`, {
    method: "POST",
    body: { variant_id: variantId, quantity, name, number },
    headers,
  });

export async function addToCart({
  variantId,
  quantity,
  countryCode,
  personalisation,
}: {
  variantId: string;
  quantity: number;
  countryCode: string;
  personalisation?: PersonalisationText;
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart");
  }

  const cart = await getOrSetCart(countryCode);

  if (!cart) {
    throw new Error("Error retrieving or creating cart");
  }

  const headers = {
    ...(await getAuthHeaders()),
  };

  const adding: Promise<unknown> = personalisation
    ? addPersonalisedItem(
        cart.id,
        variantId,
        quantity,
        personalisation,
        headers,
      )
    : sdk.store.cart.createLineItem(
        cart.id,
        {
          variant_id: variantId,
          quantity,
        },
        {},
        headers,
      );

  await adding
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts");
      updateTag(cartCacheTag);

      const fulfillmentCacheTag = await getCacheTag("fulfillment");
      updateTag(fulfillmentCacheTag);
    })
    .catch(medusaError);
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string;
  quantity: number;
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item");
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item");
  }

  const headers = {
    ...(await getAuthHeaders()),
  };

  await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts");
      updateTag(cartCacheTag);

      const fulfillmentCacheTag = await getCacheTag("fulfillment");
      updateTag(fulfillmentCacheTag);
    })
    .catch(medusaError);
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item");
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item");
  }

  const headers = {
    ...(await getAuthHeaders()),
  };

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts");
      updateTag(cartCacheTag);

      const fulfillmentCacheTag = await getCacheTag("fulfillment");
      updateTag(fulfillmentCacheTag);
    })
    .catch(medusaError);
}

export async function setShippingMethod(
  optionId: string,
): Promise<CheckoutResult> {
  const cartId = await getCartId();
  if (!cartId) return { success: false, error: CART_MISSING };

  try {
    await sdk.store.cart.addShippingMethod(
      cartId,
      { option_id: optionId },
      {},
      { ...(await getAuthHeaders()) },
    );
  } catch (error) {
    return failure(error);
  }

  updateTag(await getCacheTag("carts"));
  return { success: true };
}

export async function selectPaymentProvider(
  providerId: string,
): Promise<CheckoutResult> {
  if (!(providerId in PAYMENT_LABELS)) {
    return { success: false, error: "This payment method is not available." };
  }

  try {
    const cart = await retrieveCart();
    if (!cart) return { success: false, error: CART_MISSING };

    await sdk.store.payment.initiatePaymentSession(
      cart,
      { provider_id: providerId },
      {},
      { ...(await getAuthHeaders()) },
    );
  } catch (error) {
    return failure(error);
  }

  updateTag(await getCacheTag("carts"));
  return { success: true };
}

const setPromoCodes = async (cartId: string, promo_codes: string[]) =>
  sdk.store.cart.update(
    cartId,
    { promo_codes },
    { fields: "*promotions" },
    { ...(await getAuthHeaders()) },
  );

// Automatic offers stay by themselves, so they aren't codes here
const getPromoCodes = (cart: HttpTypes.StoreCart) =>
  cart.promotions.flatMap(({ code, is_automatic }) =>
    code && !is_automatic ? code : [],
  );

/** A new code replaces the old one, but not the vouchers made from points. */
export async function applyPromotion(code: string): Promise<CheckoutResult> {
  try {
    const cart = await retrieveCart();
    if (!cart) return { success: false, error: CART_MISSING };

    const before = getPromoCodes(cart);
    const vouchers = before.filter((used) => used.startsWith("PTS-"));
    const { cart: updated } = await setPromoCodes(cart.id, [
      ...new Set([...vouchers, code]),
    ]);

    // Medusa leaves out a code that gives no discount, without an error
    if (!getPromoCodes(updated).includes(code)) {
      await setPromoCodes(cart.id, before);
      return {
        success: false,
        error: cart.shipping_methods?.length
          ? "This code doesn't give a discount on this order."
          : "This code gives no discount yet. If it's for delivery, choose a delivery method at checkout first, then add it there.",
      };
    }
  } catch (error) {
    if (error instanceof FetchError && error.status === 400) {
      return {
        success: false,
        error: "This promo code is invalid or has expired.",
      };
    }
    return failure(error);
  }

  updateTag(await getCacheTag("carts"));
  updateTag(await getCacheTag("fulfillment"));
  return { success: true };
}

export async function removePromotion(code: string): Promise<CheckoutResult> {
  try {
    const cart = await retrieveCart();
    if (!cart) return { success: false, error: CART_MISSING };

    await setPromoCodes(
      cart.id,
      getPromoCodes(cart).filter((used) => used !== code),
    );
  } catch (error) {
    return failure(error);
  }

  updateTag(await getCacheTag("carts"));
  updateTag(await getCacheTag("fulfillment"));
  return { success: true };
}

/** Adds a voucher to the cart and keeps the promo codes that are already there. */
export async function addVoucherToCart(code: string): Promise<CheckoutResult> {
  const cartId = await getCartId();
  if (!cartId) return { success: false, error: CART_MISSING };

  let cart: HttpTypes.StoreCart;
  try {
    ({ cart } = await sdk.client.fetch<{ cart: HttpTypes.StoreCart }>(
      `/store/carts/${cartId}/promotions`,
      {
        method: "POST",
        body: { promo_codes: [code] },
        headers: await getAuthHeaders(),
      },
    ));
  } catch (error) {
    return failure(error);
  }

  updateTag(await getCacheTag("carts"));
  updateTag(await getCacheTag("fulfillment"));

  // Medusa leaves out a code that gives no discount, without an error
  return cart.promotions?.some((promotion) => promotion.code === code)
    ? { success: true }
    : { success: false, error: "This voucher doesn't work on this cart." };
}

async function saveDefaultAddress(form: AddressForm) {
  const headers = { ...(await getAuthHeaders()) };
  const address = toMedusaAddress(form);
  const { addresses } = await sdk.store.customer.listAddress(
    { limit: 100 },
    headers,
  );
  const existing = addresses.find((saved) =>
    (Object.keys(address) as (keyof typeof address)[]).every(
      (key) => (saved[key] ?? "") === address[key],
    ),
  );

  if (existing) {
    await sdk.store.customer.updateAddress(
      existing.id,
      { is_default_shipping: true },
      {},
      headers,
    );
  } else {
    await sdk.store.customer.createAddress(
      { ...address, is_default_shipping: true },
      {},
      headers,
    );
  }

  updateTag(await getCacheTag("customers"));
}

export async function saveCheckoutAddress(
  values: CheckoutForm,
): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const cartId = await getCartId();
  if (!cartId) return { success: false, error: CART_MISSING };

  const { email, shipping, billingSameAsShipping, saveDefault } = parsed.data;
  const billing = billingSameAsShipping ? shipping : values.billing;
  let warning: string | undefined;

  try {
    const before = await retrieveCart(cartId);
    const { cart } = await sdk.store.cart.update(
      cartId,
      {
        email,
        shipping_address: toMedusaAddress(shipping),
        billing_address: toMedusaAddress(billing),
      },
      { fields: "*promotions" },
      { ...(await getAuthHeaders()) },
    );
    // Another district removes the delivery method, and a code for delivery with it
    const kept = getPromoCodes(cart);
    const lost = (before ? getPromoCodes(before) : []).filter(
      (code) => !kept.includes(code),
    );
    if (lost.length) {
      warning = `Your promo code ${lost.join(", ")} was removed, because the delivery changed. Choose a delivery method, then add it again.`;
    }
  } catch (error) {
    return failure(error);
  }

  updateTag(await getCacheTag("carts"));

  if (saveDefault) {
    try {
      await saveDefaultAddress(shipping);
    } catch (error) {
      console.error("[Checkout] Saving the default address failed", error);
      return {
        success: true,
        warning: [
          "Your order address is set, but we couldn't save it to your account.",
          warning,
        ]
          .filter(Boolean)
          .join(" "),
      };
    }
  }

  return { success: true, warning };
}

// Drops an expired session. The items move to a new cart, because an order from
// the old one would belong to the account and stay hidden from the guest.
export async function continueAsGuest(): Promise<CheckoutResult> {
  const notMoved: string[] = [];
  try {
    const cart = await retrieveCart();
    if (!cart) return { success: false, error: CART_MISSING };

    const { cart: guestCart } = await sdk.store.cart.create({
      region_id: cart.region_id,
      locale: (await getLocale()) || undefined,
      items: (cart.items ?? []).flatMap((item) =>
        item.variant_id && !getPersonalisation(item)
          ? [{ variant_id: item.variant_id, quantity: item.quantity }]
          : [],
      ),
    });
    for (const item of cart.items ?? []) {
      const personalisation = getPersonalisation(item);
      if (!item.variant_id || !personalisation) continue;
      try {
        await addPersonalisedItem(
          guestCart.id,
          item.variant_id,
          item.quantity,
          personalisation,
          {},
        );
      } catch (error) {
        // An outage must not cost the customer their item. The old cart is still there.
        if (!(error instanceof FetchError) || (error.status ?? 500) >= 500) {
          throw error;
        }
        notMoved.push(getItemName(item));
      }
    }
    // After the items, because Medusa drops a code that gives no discount yet
    const promo_codes = cart.promotions.flatMap(({ code }) => code ?? []);
    if (promo_codes.length) {
      await sdk.store.cart.update(guestCart.id, { promo_codes });
    }
    await setCartId(guestCart.id);
  } catch (error) {
    return failure(error);
  }

  await removeAuthToken();
  updateTag(await getCacheTag("carts"));
  return {
    success: true,
    warning: notMoved.length
      ? `We couldn't keep these items, because they can't be ordered like this anymore: ${notMoved.join(", ")}.`
      : undefined,
  };
}

// The variants of these items that are still for sale, with their stock.
async function listItemVariants(items: { product_id?: string | null }[]) {
  const ids = [...new Set(items.flatMap(({ product_id }) => product_id ?? []))];
  if (!ids.length) return [];

  const { products } =
    await sdk.client.fetch<HttpTypes.StoreProductListResponse>(
      "/store/products",
      {
        query: {
          id: ids,
          limit: ids.length,
          fields: "id,*variants,+variants.inventory_quantity",
        },
        cache: "no-store",
      },
    );
  return products.flatMap((product) => product.variants ?? []);
}

const getItemName = (item: {
  product_title?: string | null;
  variant_title?: string | null;
  metadata?: Record<string, unknown> | null;
}) => {
  const personalisation = getPersonalisation(item);
  return [
    item.product_title,
    item.variant_title,
    personalisation && `"${formatPersonalisation(personalisation)}"`,
  ]
    .filter(Boolean)
    .join(" - ");
};

// Names the items that no longer have enough stock.
async function describeStockProblem(cart: HttpTypes.StoreCart) {
  const items = cart.items ?? [];
  const variants = await listItemVariants(items);

  const problems = items.flatMap((item) => {
    // The same product with two printed texts is two lines, but one stock
    const lines = items.filter(({ variant_id }) => variant_id === item.variant_id);
    if (lines[0] !== item) return [];
    const wanted = lines.reduce((sum, { quantity }) => sum + quantity, 0);

    const variant = variants.find(({ id }) => id === item.variant_id);
    const available = variant?.inventory_quantity ?? 0;
    if (
      !variant?.manage_inventory ||
      variant.allow_backorder ||
      available >= wanted
    ) {
      return [];
    }
    const name = getItemName({ ...item, metadata: null });
    return available > 0
      ? `only ${available} left of ${name}`
      : `${name} is sold out`;
  });

  return problems.length
    ? `Please update your cart: ${problems.join(", ")}.`
    : null;
}

/**
 * Puts the items of an earlier order in the cart again, at today's prices.
 * @returns How many lines were added, and a sentence for everything that was left out.
 */
export async function buyAgain(
  orderId: string,
  countryCode: string,
): Promise<
  { added: number; notes: string[]; error: null } | { error: string }
> {
  try {
    const [order, cart] = await Promise.all([
      retrieveOwnOrder(orderId),
      retrieveCart(),
    ]);
    if (!order) return { error: "We couldn't find this order." };

    const items = order.items ?? [];
    const variants = await listItemVariants(items);
    // Units in the cart count against the stock
    const inCart: Record<string, number> = {};
    for (const item of (!cart?.completed_at && cart?.items) || []) {
      const id = item.variant_id ?? "";
      inCart[id] = (inCart[id] ?? 0) + item.quantity;
    }

    let added = 0;
    const notes: string[] = [];
    for (const item of items) {
      const name = getItemName(item);
      const variant = variants.find(({ id }) => id === item.variant_id);
      if (!variant) {
        notes.push(`${name} is no longer for sale.`);
        continue;
      }
      const available = getAvailableQuantity(variant);
      if (available === 0) {
        notes.push(`${name} is sold out.`);
        continue;
      }
      const quantity = Math.min(
        item.quantity,
        available - (inCart[variant.id] ?? 0),
      );
      if (quantity <= 0) {
        notes.push(`Your cart already has all we have left of ${name}.`);
        continue;
      }
      try {
        await addToCart({
          variantId: variant.id,
          quantity,
          countryCode,
          personalisation: getPersonalisation(item),
        });
      } catch (error) {
        console.error("[Buy again]", error);
        notes.push(
          getPersonalisation(item)
            ? `We couldn't add ${name}. We may no longer offer this printing.`
            : `We couldn't add ${name}.`,
        );
        continue;
      }
      added += 1;
      inCart[variant.id] = (inCart[variant.id] ?? 0) + quantity;
      if (quantity < item.quantity) {
        notes.push(
          `We added ${quantity} of ${name} instead of ${item.quantity}, because there isn't more in stock.`,
        );
      }
    }
    return { added, notes, error: null };
  } catch (error) {
    console.error("[Buy again]", error);
    return { error: "We couldn't reach the store. Please try again." };
  }
}

/** Why this cart can't be ordered yet, or null. The page refreshes to show the step to fix. */
async function findCheckoutProblem(cart: CartWithCustomer, isOnline: boolean) {
  if (cart.customer?.has_account && !(await retrieveCustomer())) {
    // The refreshed page asks to sign in or continue as a guest.
    updateTag(await getCacheTag("carts"));
    return "Your session has expired.";
  }

  const options = await listCartShippingMethods(cart.id);
  const providerId = getSelectedProvider(cart);
  if (
    getCheckoutStep(cart, options) < 4 ||
    isOnlinePayment(providerId) !== isOnline
  ) {
    updateTag(await getCacheTag("carts"));
    return "Your checkout details changed. Please review them again.";
  }
  return null;
}

/** Forgets the cart that became this order and opens the confirmation page. */
async function showOrder(countryCode: string, orderId: string): Promise<never> {
  await forgetOrderedCart();
  redirect(`/${countryCode}/order/${orderId}/confirmed`);
}

async function forgetOrderedCart() {
  await removeCartId();
  updateTag(await getCacheTag("carts"));
  updateTag(await getCacheTag("orders"));
  updateTag(await getCacheTag("customers"));
}

/**
 * Opens a payment page for the current cart. The order is placed once the payment is confirmed.
 * Redirects to the order when the cart turns out to be paid already. When an earlier payment arrived
 * but goes back, the customer has to confirm with `payAgain` first.
 */
export async function payOnline(
  countryCode: string,
  payAgain: boolean,
): Promise<
  | { success: true; paymentUrl: string }
  | { success: false; error: string; canPayAgain?: boolean }
> {
  let orderId: string;

  try {
    const cart = await retrieveCart();
    if (!cart) return { success: false, error: CART_MISSING };

    if (!cart.completed_at) {
      const problem =
        (await findCheckoutProblem(cart, true)) ??
        // Better to find out now than after the payment
        (await describeStockProblem(cart));
      if (problem) return { success: false, error: problem };
    }

    const result = await sdk.client.fetch<{
      order_id: string | null;
      redirect_url: string | null;
      earlier_payment: "needs_refund" | "refunded" | null;
    }>(`/store/carts/${cart.id}/online-payment`, {
      method: "POST",
      body: { country_code: countryCode, pay_again: payAgain },
      headers: { ...(await getAuthHeaders()) },
    });
    if (result.earlier_payment) {
      const refund =
        result.earlier_payment === "refunded"
          ? "We have sent that money back to you."
          : "We will send that money back to you.";
      return {
        success: false,
        error: `We received your earlier payment, but couldn't place your order with it. ${refund} If you still want these items, you can pay again now, or choose another payment method.`,
        canPayAgain: true,
      };
    }
    if (!result.order_id) {
      return { success: true, paymentUrl: result.redirect_url! };
    }
    orderId = result.order_id;
  } catch (error) {
    return failure(error);
  }

  return showOrder(countryCode, orderId);
}

export type PaymentResult =
  | { status: "completed"; orderId: string }
  | {
      status:
        "waiting" | "failed" | "refund" | "refunded" | "unknown" | "error";
    };

/** Asks the backend, which asks the payment gateway, what became of a payment. */
export async function confirmOnlinePayment(
  paymentId: string,
  wasStopped: boolean,
): Promise<PaymentResult> {
  let result: {
    status: string;
    order_id: string | null;
    gateway_status: string;
  };
  try {
    result = await sdk.client.fetch(
      `/store/online-payments/${encodeURIComponent(paymentId)}/confirm`,
      { method: "POST", cache: "no-store" },
    );
  } catch (error) {
    if (error instanceof FetchError && error.status === 404) {
      return { status: "unknown" };
    }
    console.error("[Checkout]", error);
    return { status: "error" };
  }

  const { status, order_id, gateway_status } = result;
  if (status === "completed" && order_id) {
    // The browser may have another cart by now
    const cart = await retrieveCart(undefined, "id,completed_at").catch(
      () => null,
    );
    if (cart?.completed_at) await forgetOrderedCart();
    return { status, orderId: order_id };
  }
  if (status === "needs_refund") return { status: "refund" };
  if (status === "refunded") return { status };
  if (
    status !== "paid" &&
    (gateway_status === "failed" ||
      (gateway_status === "unknown" && wasStopped))
  ) {
    return { status: "failed" };
  }
  return { status: "waiting" };
}

/**
 * Places the order for the current cart and redirects to its confirmation page.
 * Completing the same cart again returns the same order, so a retry is safe.
 * @returns The reason the order was not placed. The cart is kept in that case.
 */
export async function placeOrder(
  countryCode: string,
): Promise<{ success: false; error: string }> {
  const cartId = await getCartId();
  if (!cartId) return { success: false, error: CART_MISSING };

  let cart: CartWithCustomer | null = null;
  let orderId: string;

  try {
    cart = await retrieveCart(cartId);
    if (!cart) return { success: false, error: CART_MISSING };

    if (!cart.completed_at) {
      const problem = await findCheckoutProblem(cart, false);
      if (problem) return { success: false, error: problem };
    }

    const result = await sdk.store.cart.complete(
      cartId,
      {},
      { ...(await getAuthHeaders()) },
    );
    if (result.type !== "order") {
      return { success: false, error: result.error.message };
    }
    orderId = result.order.id;
  } catch (error) {
    if (
      cart &&
      error instanceof FetchError &&
      /inventory|stock/i.test(error.message)
    ) {
      const problem = await describeStockProblem(cart).catch(() => null);
      if (problem) return { success: false, error: problem };
    }
    return failure(error);
  }

  return showOrder(countryCode, orderId);
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  if (cartId) {
    const cart = await retrieveCart(cartId, "id,region_id");
    if (cart && cart.region_id !== region.id) {
      await updateCart(toRegionUpdate(region.id, countryCode));
    }
    const cartCacheTag = await getCacheTag("carts");
    updateTag(cartCacheTag);
  }

  const regionCacheTag = await getCacheTag("regions");
  updateTag(regionCacheTag);

  const productsCacheTag = await getCacheTag("products");
  updateTag(productsCacheTag);

  redirect(`/${countryCode}${currentPath}`);
}

export async function listCartOptions() {
  const cartId = await getCartId();
  const headers = {
    ...(await getAuthHeaders()),
  };
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  };

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[];
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "force-cache",
  });
}

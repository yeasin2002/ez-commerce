"use server";

import { sdk } from "@lib/config";
import medusaError from "@lib/util/medusa-error";
import { FetchError } from "@medusajs/js-sdk";
import { getAuthHeaders } from "./cookies";
import type { Personalisation } from "@lib/util/personalisation";
import { HttpTypes } from "@medusajs/types";
import { refresh } from "next/cache";

type Order = HttpTypes.StoreOrder;

type TrackingLabels = {
  labels?: {
    id: string;
    tracking_number?: string | null;
    tracking_url?: string | null;
  }[];
};

/** What anyone with the order number and the email or phone may see. */
export type PublicOrder = Pick<
  Order,
  | "display_id"
  | "status"
  | "payment_status"
  | "fulfillment_status"
  | "created_at"
  | "currency_code"
  | "item_subtotal"
  | "shipping_subtotal"
  | "tax_total"
  | "total"
> & {
  discount_subtotal: number;
  canceled_at?: string | null;
  items:
    | (Pick<
        HttpTypes.StoreOrderLineItem,
        | "id"
        | "title"
        | "product_title"
        | "variant_title"
        | "thumbnail"
        | "quantity"
        | "unit_price"
      > & { personalisation?: Personalisation | null })[]
    | null;
  shipping_methods?: { id: string; name: string }[] | null;
  fulfillments?: (Pick<
    HttpTypes.StoreOrderFulfillment,
    "packed_at" | "shipped_at" | "delivered_at" | "canceled_at"
  > &
    TrackingLabels)[];
};

export type OrderDetails = Omit<Order, "fulfillments"> &
  Pick<PublicOrder, "discount_subtotal" | "canceled_at"> & {
    fulfillments?: (HttpTypes.StoreOrderFulfillment & TrackingLabels)[];
  };

export type OrderReturn = {
  id: string;
  status: "requested" | "partially_received" | "received" | "canceled";
  requested_at: string | null;
  items: {
    id: string;
    item_id: string;
    quantity: number;
    reason?: { label: string } | null;
  }[];
};

export type OrderSelfService = {
  /** Why the customer can't cancel or return. Null when they can. */
  cancel_refusal: string | null;
  return_refusal: string | null;
  refund: { refunded: number; due: number };
  returnable_items: { id: string; quantity: number }[];
  returns: OrderReturn[];
};

export type ReturnReason = { id: string; label: string };

// Returns null when the order does not exist or may not be seen by this customer.
export const retrieveOrder = async (id: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  };

  return sdk.client
    .fetch<HttpTypes.StoreOrderResponse>(`/store/orders/${id}`, {
      method: "GET",
      query: {
        fields:
          "+payment_status,*payment_collections.payments,*items,*items.metadata,*items.variant,*items.product",
      },
      headers,
      // Order status changes in the admin, so it is always read fresh.
      cache: "no-store",
    })
    .then(({ order }) => order)
    .catch((err) => {
      if (err instanceof FetchError && err.status === 404) return null;
      return medusaError(err);
    });
};

export const listOrders = async (
  limit: number = 10,
  offset: number = 0,
  filters?: Record<string, unknown>,
) => {
  const headers = {
    ...(await getAuthHeaders()),
  };

  return sdk.client
    .fetch<HttpTypes.StoreOrderListResponse>(`/store/orders`, {
      method: "GET",
      query: {
        limit,
        offset,
        order: "-created_at",
        fields:
          "*items,+items.metadata,*items.variant,*items.product,*payment_collections.payments",
        ...filters,
      },
      headers,
      // Order status changes in the admin, so it is always read fresh.
      cache: "no-store",
    })
    .then(({ orders }) => orders)
    .catch((err) => medusaError(err));
};

const OWN_ORDER_FIELDS = [
  "+item_subtotal",
  "+shipping_subtotal",
  "+discount_subtotal",
  "+tax_total",
  "+canceled_at",
  "*items",
  "*shipping_address",
  "*billing_address",
  "*shipping_methods",
  "*fulfillments",
  "*fulfillments.labels",
  "*payment_collections.payments",
].join(",");

/**
 * An order of the signed-in customer, or null. GET /store/orders/:id also returns guest orders
 * to anyone, so this uses the list, which only has the customer's own orders.
 */
export const retrieveOwnOrder = async (
  id: string,
): Promise<OrderDetails | null> => {
  const [order] = await listOrders(1, 0, { id, fields: OWN_ORDER_FIELDS });
  return (order as OrderDetails | undefined) ?? null;
};

/** What the customer can still do with their order. Null when it can't be loaded. */
export const getOrderSelfService = async (
  id: string,
): Promise<OrderSelfService | null> =>
  sdk.client
    .fetch<OrderSelfService>(
      `/store/customers/me/orders/${encodeURIComponent(id)}/self-service`,
      { headers: await getAuthHeaders(), cache: "no-store" },
    )
    .catch(() => null);

export const listReturnReasons = async (): Promise<ReturnReason[]> =>
  sdk.client
    .fetch<{ return_reasons: ReturnReason[] }>("/store/return-reasons", {
      headers: await getAuthHeaders(),
      cache: "no-store",
    })
    .then(({ return_reasons }) => return_reasons)
    .catch(() => []);

/** Runs a change to an order and returns the message to show when it fails. */
const changeOrder = async (
  id: string,
  action: "cancel" | "returns",
  body: Record<string, unknown>,
): Promise<string | null> => {
  try {
    await sdk.client.fetch(
      `/store/customers/me/orders/${encodeURIComponent(id)}/${action}`,
      { method: "POST", body, headers: await getAuthHeaders() },
    );
  } catch (error) {
    const { status, message } = error as Partial<FetchError>;
    if (status === 401)
      return "Your session has expired. Please sign in again.";
    if (status === 400 && message) return message;
    return "Something went wrong. Reload the page to see if your request went through.";
  }
  refresh();
  return null;
};

export const cancelOrder = async (id: string, reason?: string) =>
  changeOrder(id, "cancel", { reason });

export const requestReturn = async (
  id: string,
  request: {
    items: { id: string; quantity: number }[];
    reason_id?: string;
    note?: string;
  },
) => changeOrder(id, "returns", request);

/** Finds an order for someone who isn't signed in. */
export const lookupOrder = async (details: {
  order_number: string;
  contact: string;
}): Promise<
  { order: PublicOrder; error: null } | { order: null; error: string }
> => {
  try {
    const { order } = await sdk.client.fetch<{ order: PublicOrder }>(
      "/store/order-lookup",
      { method: "POST", body: details, cache: "no-store" },
    );
    return { order, error: null };
  } catch (error) {
    const { status, message } = error as Partial<FetchError>;
    return {
      order: null,
      error:
        (status === 404 || status === 429) && message
          ? message
          : "Something went wrong. Please try again.",
    };
  }
};

export const createTransferRequest = async (
  state: {
    success: boolean;
    error: string | null;
    order: HttpTypes.StoreOrder | null;
  },
  formData: FormData,
): Promise<{
  success: boolean;
  error: string | null;
  order: HttpTypes.StoreOrder | null;
}> => {
  const id = formData.get("order_id") as string;

  if (!id) {
    return { success: false, error: "Order ID is required", order: null };
  }

  const headers = await getAuthHeaders();

  return await sdk.store.order
    .requestTransfer(
      id,
      {},
      {
        fields: "id, email",
      },
      headers,
    )
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }));
};

export const acceptTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders();

  return await sdk.store.order
    .acceptTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }));
};

export const declineTransferRequest = async (id: string, token: string) => {
  const headers = await getAuthHeaders();

  return await sdk.store.order
    .declineTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch((err) => ({ success: false, error: err.message, order: null }));
};

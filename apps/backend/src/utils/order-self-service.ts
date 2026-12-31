/** What a customer may do with their own order, without asking the store. */

export const RETURN_WINDOW_DAYS = 30;

export const SELF_SERVICE_ORDER_FIELDS = [
  "id",
  "status",
  "metadata",
  "items.id",
  "items.detail.delivered_quantity",
  "items.detail.return_requested_quantity",
  "items.detail.return_received_quantity",
  "items.detail.return_dismissed_quantity",
  "fulfillments.location_id",
  "fulfillments.canceled_at",
  "fulfillments.delivered_at",
  "fulfillments.items.line_item_id",
  "fulfillments.items.quantity",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.captures.amount",
  "payment_collections.payments.refunds.amount",
];

type Amounts = { amount: unknown }[] | null;

export type SelfServiceOrder = {
  id: string;
  status: string;
  metadata?: Record<string, unknown> | null;
  items: {
    id: string;
    detail: {
      delivered_quantity: unknown;
      return_requested_quantity: unknown;
      return_received_quantity: unknown;
      return_dismissed_quantity: unknown;
    };
  }[];
  fulfillments?:
    | {
        location_id: string;
        canceled_at?: Date | string | null;
        delivered_at?: Date | string | null;
        items: { line_item_id?: string | null; quantity: unknown }[];
      }[]
    | null;
  payment_collections?:
    | { payments?: { provider_id: string; captures?: Amounts; refunds?: Amounts }[] | null }[]
    | null;
};

const sum = (rows?: Amounts) => (rows ?? []).reduce((total, { amount }) => total + Number(amount), 0);

const getPayments = (order: SelfServiceOrder) =>
  (order.payment_collections ?? []).flatMap(({ payments }) => payments ?? []);

/**
 * Money can go back by itself only when an online payment was captured. Medusa would also record a
 * "refund" for cash the store already received, although nobody gets their money back.
 */
const canUndoPayments = (order: SelfServiceOrder) =>
  getPayments(order).every(({ provider_id, captures }) => {
    const isCash = provider_id.startsWith("pp_system");
    return isCash ? !captures?.length : !!captures?.length;
  });

const isPackedOrShipped = (order: SelfServiceOrder) =>
  (order.fulfillments ?? []).some(({ canceled_at }) => !canceled_at);

/** Why the customer can't cancel this order, or null when they can */
export const getCancelRefusal = (order: SelfServiceOrder) => {
  if (order.status === "canceled") return "This order is already cancelled.";
  if (isPackedOrShipped(order)) {
    return "This order is already packed, so it can't be cancelled here. Please contact us.";
  }
  if (order.status !== "pending" || !canUndoPayments(order)) {
    return "This order can't be cancelled here. Please contact us.";
  }
  return null;
};

/** Money received for a cancelled order, split into what went back and what didn't yet. */
export const getRefund = (order: SelfServiceOrder) => {
  const payments = order.status === "canceled" ? getPayments(order) : [];
  const captured = payments.reduce((total, { captures }) => total + sum(captures), 0);
  const refunded = payments.reduce((total, { refunds }) => total + sum(refunds), 0);
  return { refunded, due: Math.max(0, captured - refunded) };
};

/** Fulfillments the customer received in the last 30 days */
export const getReturnableFulfillments = (order: SelfServiceOrder, now = Date.now()) =>
  (order.fulfillments ?? []).filter(
    ({ canceled_at, delivered_at }) =>
      !canceled_at &&
      !!delivered_at &&
      now - new Date(delivered_at).getTime() <= RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

/** Quantities that were delivered in time and aren't part of another return */
export const getReturnableItems = (order: SelfServiceOrder, now = Date.now()) => {
  if (order.status === "canceled") return [];

  const recentItems = getReturnableFulfillments(order, now).flatMap(({ items }) => items);

  return order.items
    .map(({ id, detail }) => {
      const deliveredInTime = recentItems
        .filter(({ line_item_id }) => line_item_id === id)
        .reduce((total, { quantity }) => total + Number(quantity), 0);
      const stillWithCustomer =
        Number(detail.delivered_quantity) -
        Number(detail.return_requested_quantity) -
        Number(detail.return_received_quantity) -
        Number(detail.return_dismissed_quantity);
      return { id, quantity: Math.min(deliveredInTime, stillWithCustomer) };
    })
    .filter(({ quantity }) => quantity > 0);
};

/** Why the customer can't return anything from this order, or null when they can */
export const getReturnRefusal = (order: SelfServiceOrder, now = Date.now()) => {
  if (getReturnableItems(order, now).length) return null;
  if (order.status === "canceled") return "This order is cancelled.";
  if (!order.items.some(({ detail }) => Number(detail.delivered_quantity) > 0)) {
    return `You can return items within ${RETURN_WINDOW_DAYS} days of delivery.`;
  }
  return getReturnableFulfillments(order, now).length
    ? "Every delivered item is already part of a return."
    : `Items can be returned within ${RETURN_WINDOW_DAYS} days of delivery. That time has passed.`;
};

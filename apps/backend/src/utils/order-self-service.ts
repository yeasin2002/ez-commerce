/** What a customer may do with their own order, without asking the store. */

export const RETURN_WINDOW_DAYS = 30;
const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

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

/** Medusa can't load these together with the order */
export const SELF_SERVICE_RETURN_FIELDS = [
  "status",
  "requested_at",
  "items.item_id",
  "items.quantity",
];

export type SelfServiceReturn = {
  status: string;
  requested_at?: Date | string | null;
  items?: { item_id: string; quantity: unknown }[] | null;
};

const sum = (rows?: Amounts) => (rows ?? []).reduce((total, { amount }) => total + Number(amount), 0);

const getPayments = (order: SelfServiceOrder) =>
  (order.payment_collections ?? []).flatMap(({ payments }) => payments ?? []);

/** Medusa also records a "refund" for cash, although nobody gets their money back. */
const isCash = (provider_id: string) => provider_id.startsWith("pp_system");

/** Money can go back by itself only when an online payment was captured. */
const canUndoPayments = (order: SelfServiceOrder) =>
  getPayments(order).every(({ provider_id, captures }) =>
    isCash(provider_id) ? !captures?.length : !!captures?.length
  );

const isPackedOrShipped = (order: SelfServiceOrder) =>
  (order.fulfillments ?? []).some(({ canceled_at }) => !canceled_at);

/**
 * Why the customer can't cancel this order, or null when they can. `isAtCourier` also counts a
 * parcel whose booking failed, because the courier may have it all the same.
 */
export const getCancelRefusal = (order: SelfServiceOrder, isAtCourier: boolean) => {
  if (order.status === "canceled") return "This order is already cancelled.";
  if (isPackedOrShipped(order)) {
    return "This order is already packed, so it can't be cancelled here. Please contact us.";
  }
  if (isAtCourier) {
    return "This order is being prepared for delivery, so it can't be cancelled here. Please contact us.";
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
  const refunded = payments
    .filter(({ provider_id }) => !isCash(provider_id))
    .reduce((total, { refunds }) => total + sum(refunds), 0);
  return { refunded, due: Math.max(0, captured - refunded) };
};

/** Fulfillments the customer received in the last 30 days */
export const getReturnableFulfillments = (order: SelfServiceOrder, now = Date.now()) =>
  (order.fulfillments ?? []).filter(
    ({ canceled_at, delivered_at }) =>
      !canceled_at &&
      !!delivered_at &&
      now - new Date(delivered_at).getTime() <= RETURN_WINDOW_MS
  );

const getUnreturnedQuantity = ({ detail }: SelfServiceOrder["items"][number]) =>
  Number(detail.delivered_quantity) -
  Number(detail.return_requested_quantity) -
  Number(detail.return_received_quantity) -
  Number(detail.return_dismissed_quantity);

/** Units of an item that were delivered in the last 30 days and not returned since */
const getRecentQuantity = (
  itemId: string,
  order: SelfServiceOrder,
  returns: SelfServiceReturn[],
  now: number
) => {
  const packages = (order.fulfillments ?? [])
    .filter(({ canceled_at, delivered_at }) => !canceled_at && !!delivered_at)
    .map(({ delivered_at, items }) => ({
      time: new Date(delivered_at!).getTime(),
      quantity: items
        .filter(({ line_item_id }) => line_item_id === itemId)
        .reduce((total, { quantity }) => total + Number(quantity), 0),
    }))
    .sort((a, b) => a.time - b.time);
  const isInTime = (delivered: number, at: number) =>
    delivered <= at && at - delivered <= RETURN_WINDOW_MS;

  const pastReturns = returns
    .filter(({ status }) => status !== "canceled")
    .map(({ requested_at, items }) => ({
      time: new Date(requested_at ?? now).getTime(),
      quantity: (items ?? [])
        .filter(({ item_id }) => item_id === itemId)
        .reduce((total, { quantity }) => total + Number(quantity), 0),
    }))
    .sort((a, b) => a.time - b.time);

  // A return took units from the oldest package that was in time on that day. Staff can accept more.
  for (const { time, quantity } of pastReturns) {
    let left = quantity;
    const inTime = packages.filter((delivered) => isInTime(delivered.time, time));
    for (const delivered of [...inTime, ...packages]) {
      const taken = Math.min(left, delivered.quantity);
      delivered.quantity -= taken;
      left -= taken;
    }
  }

  return packages
    .filter(({ time }) => isInTime(time, now))
    .reduce((total, { quantity }) => total + quantity, 0);
};

/** Quantities that were delivered in time and aren't part of another return */
export const getReturnableItems = (
  order: SelfServiceOrder,
  returns: SelfServiceReturn[],
  now = Date.now()
) => {
  if (order.status === "canceled") return [];

  return order.items
    .map((item) => ({
      id: item.id,
      quantity: Math.min(
        getRecentQuantity(item.id, order, returns, now),
        getUnreturnedQuantity(item)
      ),
    }))
    .filter(({ quantity }) => quantity > 0);
};

/** Why the customer can't return anything from this order, or null when they can */
export const getReturnRefusal = (
  order: SelfServiceOrder,
  returns: SelfServiceReturn[],
  now = Date.now()
) => {
  if (getReturnableItems(order, returns, now).length) return null;
  if (order.status === "canceled") return "This order is cancelled.";
  if (!order.items.some(({ detail }) => Number(detail.delivered_quantity) > 0)) {
    return `You can return items within ${RETURN_WINDOW_DAYS} days of delivery.`;
  }
  return order.items.some((item) => getUnreturnedQuantity(item) > 0)
    ? `Items can be returned within ${RETURN_WINDOW_DAYS} days of delivery. That time has passed.`
    : "Every delivered item is already part of a return.";
};

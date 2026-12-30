import {
  canCancelOrder,
  getRefund,
  getReturnableItems,
  SelfServiceOrder,
} from "../order-self-service";
import { normalizePhone } from "../phone";

const NOW = new Date("2026-06-30T12:00:00Z").getTime();
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000);

const createOrder = (data: Partial<SelfServiceOrder> = {}): SelfServiceOrder => ({
  id: "order_1",
  status: "pending",
  items: [],
  fulfillments: [],
  payment_collections: [],
  ...data,
});

const payment = (provider_id: string, captured = 0, refunded = 0) => [
  {
    payments: [
      {
        provider_id,
        captures: captured ? [{ amount: captured }] : [],
        refunds: refunded ? [{ amount: refunded }] : [],
      },
    ],
  },
];
const COD = "pp_system_default";
const ONLINE = "pp_sslcommerz_sslcommerz";

const item = (delivered: number, requested = 0, received = 0) => ({
  id: "item_1",
  detail: {
    delivered_quantity: delivered,
    return_requested_quantity: requested,
    return_received_quantity: received,
    return_dismissed_quantity: 0,
  },
});
const delivery = (delivered_at: Date | null, quantity: number) => ({
  location_id: "loc_1",
  delivered_at,
  items: [{ line_item_id: "item_1", quantity }],
});

describe("canCancelOrder", () => {
  it.each([
    ["an unpaid cash order", { payment_collections: payment(COD) }, true],
    ["a paid online order", { payment_collections: payment(ONLINE, 100) }, true],
    // Medusa would record a refund that nobody receives
    ["cash the store already received", { payment_collections: payment(COD, 100) }, false],
    ["an online payment still on hold", { payment_collections: payment(ONLINE) }, false],
    ["a cancelled order", { status: "canceled" }, false],
    ["a packed order", { fulfillments: [delivery(null, 1)] }, false],
    [
      "an order whose package was cancelled",
      { fulfillments: [{ ...delivery(null, 1), canceled_at: daysAgo(1) }] },
      true,
    ],
  ])("%s", (_, data, expected) => {
    expect(canCancelOrder(createOrder(data))).toBe(expected);
  });
});

describe("getRefund", () => {
  it("tells what went back and what is still due", () => {
    const refund = (data: Partial<SelfServiceOrder>) => getRefund(createOrder(data));
    const status = "canceled";

    expect(refund({ status, payment_collections: payment(ONLINE, 100, 100) })).toEqual({
      refunded: 100,
      due: 0,
    });
    expect(refund({ status, payment_collections: payment(ONLINE, 100) })).toEqual({
      refunded: 0,
      due: 100,
    });
    expect(refund({ payment_collections: payment(ONLINE, 100) })).toEqual({ refunded: 0, due: 0 });
  });
});

describe("getReturnableItems", () => {
  const returnable = (data: Partial<SelfServiceOrder>) =>
    getReturnableItems(createOrder(data), NOW)[0]?.quantity ?? 0;

  it("allows returns for 30 days after delivery", () => {
    expect(returnable({ items: [item(2)], fulfillments: [delivery(daysAgo(30), 2)] })).toBe(2);
    expect(returnable({ items: [item(2)], fulfillments: [delivery(daysAgo(30.01), 2)] })).toBe(0);
  });

  it("counts every package from its own delivery date", () => {
    const fulfillments = [delivery(daysAgo(40), 2), delivery(daysAgo(5), 1)];
    expect(returnable({ items: [item(3)], fulfillments })).toBe(1);
  });

  it("leaves out what isn't delivered or is already in a return", () => {
    expect(returnable({ items: [item(0)], fulfillments: [delivery(null, 2)] })).toBe(0);
    const fulfillments = [delivery(daysAgo(1), 3)];
    expect(returnable({ items: [item(3, 1, 1)], fulfillments })).toBe(1);
    expect(returnable({ items: [item(3, 3)], fulfillments })).toBe(0);
  });
});

describe("normalizePhone", () => {
  it.each(["01711000111", "+8801711000111", "+880 1711-000111", "008801711000111", "+88 01711 000111"])(
    "%s",
    (phone) => expect(normalizePhone(phone)).toBe("01711000111")
  );
});

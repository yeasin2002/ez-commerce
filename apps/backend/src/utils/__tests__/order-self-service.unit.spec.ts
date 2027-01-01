import {
  getCancelRefusal,
  getRefund,
  getReturnableItems,
  getReturnRefusal,
  SelfServiceOrder,
  SelfServiceReturn,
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

const pastReturn = (requested_at: Date, quantity: number, status = "requested") => ({
  status,
  requested_at,
  items: [{ item_id: "item_1", quantity }],
});

describe("getCancelRefusal", () => {
  it.each([
    ["an unpaid cash order", { payment_collections: payment(COD) }, null],
    ["a paid online order", { payment_collections: payment(ONLINE, 100) }, null],
    // Medusa would record a refund that nobody receives
    ["cash the store already received", { payment_collections: payment(COD, 100) }, "can't be cancelled here"],
    ["an online payment still on hold", { payment_collections: payment(ONLINE) }, "can't be cancelled here"],
    ["a cancelled order", { status: "canceled" }, "already cancelled"],
    ["a packed order", { fulfillments: [delivery(null, 1)] }, "already packed"],
    [
      "an order whose package was cancelled",
      { fulfillments: [{ ...delivery(null, 1), canceled_at: daysAgo(1) }] },
      null,
    ],
  ])("%s", (_, data, expected) => {
    const refusal = getCancelRefusal(createOrder(data), false);
    if (expected) expect(refusal).toContain(expected);
    else expect(refusal).toBeNull();
  });

  it("refuses when the courier has the parcel", () => {
    expect(getCancelRefusal(createOrder(), true)).toContain("being prepared for delivery");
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

  it("doesn't count the refund Medusa records for cash", () => {
    const order = createOrder({ status: "canceled", payment_collections: payment(COD, 100, 100) });
    expect(getRefund(order)).toEqual({ refunded: 0, due: 100 });
  });
});

describe("getReturnableItems", () => {
  const returnable = (data: Partial<SelfServiceOrder>, returns: SelfServiceReturn[] = []) =>
    getReturnableItems(createOrder(data), returns, NOW)[0]?.quantity ?? 0;

  it("allows returns for 30 days after delivery", () => {
    expect(returnable({ items: [item(2)], fulfillments: [delivery(daysAgo(30), 2)] })).toBe(2);
    expect(returnable({ items: [item(2)], fulfillments: [delivery(daysAgo(30.01), 2)] })).toBe(0);
  });

  it("counts every package from its own delivery date", () => {
    const fulfillments = [delivery(daysAgo(40), 2), delivery(daysAgo(5), 1)];
    expect(returnable({ items: [item(3)], fulfillments })).toBe(1);
  });

  it("takes an earlier return from the package it can have come from", () => {
    const fulfillments = [delivery(daysAgo(40), 2), delivery(daysAgo(5), 1)];
    const order = { items: [item(3, 1)], fulfillments };
    // Two days ago only the recent package could be returned
    expect(returnable(order, [pastReturn(daysAgo(2), 1)])).toBe(0);
    // Before the recent package arrived, it can only be a unit of the old one
    expect(returnable(order, [pastReturn(daysAgo(20), 1)])).toBe(1);
    expect(
      returnable({ items: [item(3)], fulfillments }, [pastReturn(daysAgo(2), 1, "canceled")])
    ).toBe(1);
  });

  it("leaves out what isn't delivered or is already in a return", () => {
    expect(returnable({ items: [item(0)], fulfillments: [delivery(null, 2)] })).toBe(0);
    const fulfillments = [delivery(daysAgo(1), 3)];
    expect(
      returnable({ items: [item(3, 1, 1)], fulfillments }, [pastReturn(daysAgo(0), 2)])
    ).toBe(1);
    expect(returnable({ items: [item(3, 3)], fulfillments })).toBe(0);
  });
});

describe("getReturnRefusal", () => {
  it.each([
    ["delivered items", [item(1)], [delivery(daysAgo(1), 1)], null],
    ["nothing delivered yet", [item(0)], [delivery(null, 1)], "within 30 days of delivery"],
    ["delivered too long ago", [item(1)], [delivery(daysAgo(31), 1)], "That time has passed"],
    ["everything already in a return", [item(1, 1)], [delivery(daysAgo(1), 1)], "already part of a return"],
  ])("%s", (_, items, fulfillments, expected) => {
    const refusal = getReturnRefusal(createOrder({ items, fulfillments }), [], NOW);
    if (expected) expect(refusal).toContain(expected);
    else expect(refusal).toBeNull();
  });
});

describe("normalizePhone", () => {
  it.each(["01711000111", "+8801711000111", "+880 1711-000111", "008801711000111", "+88 01711 000111"])(
    "%s",
    (phone) => expect(normalizePhone(phone)).toBe("01711000111")
  );
});

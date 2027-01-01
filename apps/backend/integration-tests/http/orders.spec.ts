import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  cancelOrderFulfillmentWorkflow,
  cancelOrderWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  deleteReturnReasonsWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import updateSoldCounts from "../../src/jobs/update-sold-counts";
import addReturnReasons from "../../src/migration-scripts/add-return-reasons";
import seed from "../../src/migration-scripts/initial-data-seed";

jest.setTimeout(240 * 1000);

const PHONE = "+880 1711-000111";
const PASSWORD = "supersecret";
const NOT_FOUND = {
  type: "not_found",
  message: "We couldn't find an order with these details.",
};

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let variant: { id: string; product_id: string };
    let otherVariant: { id: string; product_id: string };

    // 4xx responses are returned instead of thrown
    const config = (token?: string) => ({
      headers: {
        "x-publishable-api-key": publishableKey,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      validateStatus: () => true,
    });
    const get = (path: string, token?: string) => api.get(path, config(token));
    const post = (path: string, body: unknown = {}, token?: string) =>
      api.post(path, body, config(token));

    const createCustomer = async (email: string) => {
      const credentials = { email, password: PASSWORD };
      const registered = await post("/auth/customer/emailpass/register", credentials);
      await post("/store/customers", { email }, registered.data.token);
      const { data } = await post("/auth/customer/emailpass", credentials);
      return data.token as string;
    };

    const createOrder = async ({
      token,
      quantity = 1,
      variantId = variant.id,
      phone = PHONE,
    }: { token?: string; quantity?: number; variantId?: string; phone?: string } = {}) => {
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1, Road 1",
        city: "Test City",
        province: "BD-13",
        country_code: "bd",
        phone,
      };
      const { data } = await post(
        "/store/carts",
        {
          region_id: regionId,
          email: "Buyer@example.com",
          shipping_address: address,
          billing_address: address,
          items: [{ variant_id: variantId, quantity }],
        },
        token
      );
      const cartId = data.cart.id;
      const { data: options } = await get(`/store/shipping-options?cart_id=${cartId}`);
      await post(
        `/store/carts/${cartId}/shipping-methods`,
        { option_id: options.shipping_options[0].id },
        token
      );
      const { data: collection } = await post(
        "/store/payment-collections",
        { cart_id: cartId },
        token
      );
      await post(
        `/store/payment-collections/${collection.payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" },
        token
      );
      const completed = await post(`/store/carts/${cartId}/complete`, {}, token);
      expect(completed.data.type).toBe("order");
      return completed.data.order as { id: string; display_id: number };
    };

    const query = async (entity: string, fields: string[], filters: object) =>
      (
        await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity, fields, filters })
      ).data as any[];

    const getItems = async (orderId: string) =>
      (await query("order", ["items.id"], { id: orderId }))[0].items as { id: string }[];

    const pack = async (orderId: string, quantity = 1) => {
      const items = (await getItems(orderId)).map(({ id }) => ({ id, quantity }));
      const { result } = await createOrderFulfillmentWorkflow(getContainer()).run({
        input: { order_id: orderId, items },
      });
      return { id: result.id, items };
    };

    const deliver = async (orderId: string, quantity = 1) => {
      const container = getContainer();
      const { id, items } = await pack(orderId, quantity);
      await createOrderShipmentWorkflow(container).run({
        input: {
          order_id: orderId,
          fulfillment_id: id,
          items,
          labels: [
            {
              tracking_number: "TRACK-1",
              tracking_url: "https://example.com/TRACK-1",
              label_url: "https://example.com/label",
            },
          ],
        },
      });
      await markOrderFulfillmentAsDeliveredWorkflow(container).run({
        input: { orderId, fulfillmentId: id },
      });
      return id;
    };

    const sql = (text: string, values: unknown[]) =>
      getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION).raw(text, values as any);

    beforeAll(async () => {
      const container = getContainer();
      // `medusa db:migrate` creates this one through a core migration script
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });

      const [key] = await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" });
      publishableKey = key.token;
      const [region] = await container
        .resolve(Modules.REGION)
        .listRegions({ currency_code: "bdt" });
      regionId = region.id;
      const products = await container
        .resolve(Modules.PRODUCT)
        .listProducts({}, { relations: ["variants"], take: 2 });
      [variant, otherVariant] = products.map(({ id, variants }) => ({
        id: variants[0].id,
        product_id: id,
      }));
    });

    describe("order lookup", () => {
      const lookup = (order_number: unknown, contact: unknown) =>
        post("/store/order-lookup", { order_number, contact });

      it("finds an order by its email or phone, however they are written", async () => {
        const { display_id } = await createOrder();

        for (const contact of [
          "buyer@example.com",
          " BUYER@Example.com ",
          "01711000111",
          "+8801711000111",
          "8801711-000111",
        ]) {
          const res = await lookup(`#${display_id}`, contact);
          expect(res.status).toBe(200);
          expect(res.data.order.display_id).toBe(display_id);
        }
      });

      it("shows progress, items, total and tracking, but no personal details", async () => {
        const { id, display_id } = await createOrder({ quantity: 2 });
        await deliver(id, 2);

        const { data } = await lookup(String(display_id), PHONE);

        expect(data.order).toMatchObject({
          display_id,
          status: "pending",
          fulfillment_status: "delivered",
          payment_status: "authorized",
          currency_code: "bdt",
          item_subtotal: expect.any(Number),
          total: expect.any(Number),
          items: [{ product_title: expect.any(String), quantity: 2 }],
          shipping_methods: [{ name: expect.any(String) }],
          fulfillments: [
            {
              delivered_at: expect.any(String),
              labels: [
                { tracking_number: "TRACK-1", tracking_url: "https://example.com/TRACK-1" },
              ],
            },
          ],
        });
        expect(data.order.total).toBeGreaterThan(data.order.item_subtotal);
        const body = JSON.stringify(data);
        for (const secret of [id, "1711", "House 1", "Test City", "Rahim", "uyer@", "/label"]) {
          expect(body).not.toContain(secret);
        }
      });

      it("gives one answer for an unknown order and for wrong details", async () => {
        const { display_id } = await createOrder({ phone: "01811000222" });

        for (const [number, contact] of [
          ["999999999", "01811000222"],
          [String(display_id), "01811000223"],
          [String(display_id), "other@example.com"],
          [String(display_id), "------"],
        ]) {
          const res = await lookup(number, contact);
          expect(res.status).toBe(404);
          expect(res.data).toEqual(NOT_FOUND);
        }
      });

      it("rejects malformed input", async () => {
        for (const [number, contact] of [
          ["abc", PHONE],
          ["", PHONE],
          [{ $gt: 0 }, PHONE],
          ["1", ""],
          ["1", { $ne: null }],
        ]) {
          expect((await lookup(number, contact)).status).toBe(400);
        }
      });

      it("stops guessing by phone and by order number", async () => {
        const { id } = await createOrder({ phone: "01911000333" });
        // Every test starts at order 1 again, and the limiter still counts the earlier attempts
        const display_id = 800000;
        await sql('update "order" set display_id = ? where id = ?', [display_id, id]);

        // One phone, many orders, with the number written differently each time
        for (let i = 0; i < 10; i++) {
          const contact = i % 2 ? "01911000444" : "+880 1911 000444";
          expect((await lookup(String(900000 + i), contact)).status).toBe(404);
        }
        expect((await lookup("900100", "01911000444")).status).toBe(429);

        // One order, many phones. Order numbers that don't exist are limited the same way, so the
        // limit reveals nothing.
        for (const number of [display_id, 800001]) {
          const guess = (i: number) => lookup(String(number), `01911${number + i}`);
          for (let i = 0; i < 50; i++) expect((await guess(i)).status).toBe(404);
          // Someone else's guesses don't lock the buyer out
          expect((await lookup(String(number), "01911000333")).status).toBe(
            number === display_id ? 200 : 404
          );
          for (let i = 50; i < 99; i++) expect((await guess(i)).status).toBe(404);
          expect((await guess(99)).status).toBe(429);
        }
      });
    });

    describe("cancelling an order", () => {
      const cancel = (orderId: string, token?: string, body = {}) =>
        post(`/store/customers/me/orders/${orderId}/cancel`, body, token);
      const getRefusal = async (orderId: string, token: string) =>
        (await get(`/store/customers/me/orders/${orderId}/self-service`, token)).data
          .cancel_refusal;
      const getStatus = async (orderId: string) =>
        (await query("order", ["status"], { id: orderId }))[0].status;
      const getReserved = async () => {
        const [{ inventory_items }] = await query(
          "product_variant",
          ["inventory_items.inventory.location_levels.reserved_quantity"],
          { id: variant.id }
        );
        return Number(inventory_items[0].inventory.location_levels[0].reserved_quantity);
      };
      const pay = async (orderId: string, providerId: string) => {
        const [{ payment_collections }] = await query(
          "order",
          ["payment_collections.payments.id"],
          { id: orderId }
        );
        const paymentId = payment_collections[0].payments[0].id;
        await getContainer().resolve(Modules.PAYMENT).capturePayment({ payment_id: paymentId });
        await sql("update payment set provider_id = ? where id = ?", [providerId, paymentId]);
        return paymentId as string;
      };

      it("cancels the order, releases its stock and keeps the reason", async () => {
        const token = await createCustomer("cancel@example.com");
        const before = await getReserved();
        const { id } = await createOrder({ token, quantity: 3 });
        expect(await getReserved()).toBe(before + 3);
        expect(await getRefusal(id, token)).toBeNull();

        const res = await cancel(id, token, { reason: "Ordered twice" });

        expect(res.status).toBe(200);
        expect(res.data).toEqual({ refund: { refunded: 0, due: 0 } });
        const [order] = await query("order", ["status", "canceled_at", "metadata"], { id });
        expect(order).toMatchObject({
          status: "canceled",
          canceled_at: expect.any(Date),
          metadata: { cancellation_reason: "Ordered twice" },
        });
        expect(await getReserved()).toBe(before);
        expect(await getRefusal(id, token)).toBe("This order is already cancelled.");

        const again = await cancel(id, token);
        expect(again.status).toBe(400);
        expect(again.data.message).toBe("This order is already cancelled.");
      });

      it("cancels once when the request is sent twice at the same time", async () => {
        const token = await createCustomer("cancel-twice@example.com");
        const { id } = await createOrder({ token });

        const results = await Promise.all([cancel(id, token), cancel(id, token)]);

        expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);
      });

      it("works only for the owner of the order", async () => {
        const token = await createCustomer("cancel-owner@example.com");
        const other = await createCustomer("cancel-other@example.com");
        const { id } = await createOrder({ token });
        const guestOrder = await createOrder();

        expect((await cancel(id)).status).toBe(401);
        expect((await cancel(id, other)).status).toBe(404);
        expect((await cancel(guestOrder.id, other)).status).toBe(404);
        const selfService = `/store/customers/me/orders/${id}/self-service`;
        expect((await get(selfService)).status).toBe(401);
        expect((await get(selfService, other)).status).toBe(404);
        expect(await getStatus(id)).toBe("pending");
      });

      it("refuses once the order is packed, until that package is cancelled", async () => {
        const token = await createCustomer("cancel-packed@example.com");
        const { id } = await createOrder({ token });
        const fulfillment = await pack(id);

        expect(await getRefusal(id, token)).toContain("already packed");
        const refused = await cancel(id, token);
        expect(refused.status).toBe(400);
        expect(refused.data.message).toContain("already packed");
        expect(await getStatus(id)).toBe("pending");

        await cancelOrderFulfillmentWorkflow(getContainer()).run({
          input: { order_id: id, fulfillment_id: fulfillment.id },
        });
        expect((await cancel(id, token)).status).toBe(200);
      });

      it("doesn't claim to refund cash", async () => {
        const token = await createCustomer("cancel-cash@example.com");
        const { id } = await createOrder({ token });
        await pay(id, "pp_system_default");

        expect(await getRefusal(id, token)).toContain("can't be cancelled here");
        expect((await cancel(id, token)).status).toBe(400);
        expect(await getStatus(id)).toBe("pending");
      });

      // The provider isn't installed here, so its answer is simulated
      it.each([
        ["accepts", true],
        ["refuses", false],
      ])("tells the truth when the online provider %s the refund", async (_, accepted) => {
        const token = await createCustomer(`cancel-online-${accepted}@example.com`);
        const { id } = await createOrder({ token });
        const paymentId = await pay(id, "pp_sslcommerz_sslcommerz");
        const paymentModule: any = getContainer().resolve(Modules.PAYMENT);
        const refund = jest
          .spyOn(paymentModule.paymentProviderService_, "refundPayment")
          .mockImplementation(async () => {
            if (!accepted) throw new Error("Gateway is down");
            return { data: {} };
          });

        const res = await cancel(id, token);
        expect(refund).toHaveBeenCalledTimes(1);
        expect(refund.mock.calls[0][0]).toBe("pp_sslcommerz_sslcommerz");
        refund.mockRestore();

        expect(res.status).toBe(200);
        expect(await getStatus(id)).toBe("canceled");
        const [{ amount, refunds }] = await query("payment", ["amount", "refunds.amount"], {
          id: paymentId,
        });
        expect(res.data.refund).toEqual(
          accepted ? { refunded: amount, due: 0 } : { refunded: 0, due: amount }
        );
        expect(refunds).toHaveLength(accepted ? 1 : 0);
        const { data } = await get(`/store/customers/me/orders/${id}/self-service`, token);
        expect(data.refund).toEqual(res.data.refund);
        const [{ metadata }] = await query("order", ["metadata"], { id });
        expect(metadata?.refund_due).toBe(accepted ? undefined : amount);
      });
    });

    describe("returns", () => {
      const requestReturn = (orderId: string, token: string | undefined, body: object) =>
        post(`/store/customers/me/orders/${orderId}/returns`, body, token);
      const getSelfService = async (orderId: string, token: string) =>
        (await get(`/store/customers/me/orders/${orderId}/self-service`, token)).data;

      it("creates a Medusa return that staff see, without returning more than delivered", async () => {
        const token = await createCustomer("return@example.com");
        const { id } = await createOrder({ token, quantity: 3 });
        const [item] = await getItems(id);
        await deliver(id, 2);
        const { data } = await get("/store/return-reasons", token);
        const reason = data.return_reasons.find((r: any) => r.value === "damaged");
        expect((await getSelfService(id, token)).returnable_items).toEqual([
          { id: item.id, quantity: 2 },
        ]);

        const tooMany = await requestReturn(id, token, { items: [{ id: item.id, quantity: 3 }] });
        expect(tooMany.status).toBe(400);

        const res = await requestReturn(id, token, {
          items: [{ id: item.id, quantity: 1 }],
          reason_id: reason.id,
          note: "Swap for another one",
        });
        expect(res.status).toBe(200);

        const [created] = await query(
          "return",
          ["status", "order_id", "location_id", "items.*", "items.reason.label"],
          { id: res.data.return.id }
        );
        expect(created).toMatchObject({
          status: "requested",
          order_id: id,
          location_id: expect.any(String),
          items: [
            {
              item_id: item.id,
              quantity: 1,
              note: "Swap for another one",
              reason: { label: "Damaged or faulty" },
            },
          ],
        });
        expect(await getSelfService(id, token)).toMatchObject({
          cancel_refusal: expect.stringContaining("already packed"),
          return_refusal: null,
          returnable_items: [{ id: item.id, quantity: 1 }],
          returns: [
            {
              status: "requested",
              requested_at: expect.any(String),
              items: [{ item_id: item.id, quantity: 1, reason: { label: "Damaged or faulty" } }],
            },
          ],
        });

        const twice = await requestReturn(id, token, { items: [{ id: item.id, quantity: 2 }] });
        expect(twice.status).toBe(400);
      });

      it("gives a store seeded earlier its return reasons, once", async () => {
        const container = getContainer();
        const getReasons = () => query("return_reason", ["id", "value"], {});
        const seeded = await getReasons();
        expect(seeded).toHaveLength(4);
        await addReturnReasons({ container });
        expect(await getReasons()).toEqual(seeded);

        await deleteReturnReasonsWorkflow(container).run({
          input: { ids: seeded.map(({ id }) => id) },
        });
        await addReturnReasons({ container });
        await addReturnReasons({ container });
        expect((await getReasons()).map(({ value }) => value).sort()).toEqual(
          seeded.map(({ value }) => value).sort()
        );
      });

      it("accepts one of two identical requests sent at the same time", async () => {
        const token = await createCustomer("return-twice@example.com");
        const { id } = await createOrder({ token });
        const [item] = await getItems(id);
        await deliver(id);

        const body = { items: [{ id: item.id, quantity: 1 }] };
        const results = await Promise.all([
          requestReturn(id, token, body),
          requestReturn(id, token, body),
        ]);

        expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);
        expect(await query("return", ["id"], { order_id: id })).toHaveLength(1);
      });

      it("doesn't swap a unit that is too old for a recent one that was returned", async () => {
        const token = await createCustomer("return-split@example.com");
        const { id } = await createOrder({ token, quantity: 2 });
        const [item] = await getItems(id);
        const body = { items: [{ id: item.id, quantity: 1 }] };
        const oldPackage = await deliver(id);
        await sql("update fulfillment set delivered_at = now() - interval '40 days' where id = ?", [
          oldPackage,
        ]);
        await deliver(id);

        expect((await requestReturn(id, token, body)).status).toBe(200);

        expect(await getSelfService(id, token)).toMatchObject({
          returnable_items: [],
          return_refusal: expect.stringContaining("That time has passed"),
        });
        expect((await requestReturn(id, token, body)).status).toBe(400);
        expect(await query("return", ["id"], { order_id: id })).toHaveLength(1);
      });

      it("refuses undelivered orders and orders delivered over 30 days ago", async () => {
        const token = await createCustomer("return-late@example.com");
        const { id } = await createOrder({ token });
        const [item] = await getItems(id);
        const body = { items: [{ id: item.id, quantity: 1 }] };
        expect((await requestReturn(id, token, body)).status).toBe(400);

        const fulfillmentId = await deliver(id);
        await sql("update fulfillment set delivered_at = now() - interval '31 days' where id = ?", [
          fulfillmentId,
        ]);

        expect((await getSelfService(id, token)).returnable_items).toEqual([]);
        const late = await requestReturn(id, token, body);
        expect(late.status).toBe(400);
        expect(late.data.message).toContain("within 30 days");
        expect(await query("return", ["id"], { order_id: id })).toHaveLength(0);
      });

      it("accepts only the owner's own items and valid input", async () => {
        const token = await createCustomer("return-owner@example.com");
        const other = await createCustomer("return-other@example.com");
        const { id } = await createOrder({ token });
        const otherOrder = await createOrder({ token: other });
        const [item] = await getItems(id);
        const [otherItem] = await getItems(otherOrder.id);
        await deliver(id);
        await deliver(otherOrder.id);
        const line = { id: item.id, quantity: 1 };

        expect((await requestReturn(id, undefined, { items: [line] })).status).toBe(401);
        expect((await requestReturn(id, other, { items: [line] })).status).toBe(404);
        for (const body of [
          {},
          { items: [] },
          { items: [{ ...line, quantity: 0 }] },
          { items: [{ ...line, quantity: 0.5 }] },
          { items: [line, line] },
          { items: [{ ...line, id: otherItem.id }] },
          { items: [line], reason_id: "rr_unknown" },
        ]) {
          expect((await requestReturn(id, token, body)).status).toBe(400);
        }
        expect(await query("return", ["id"], { order_id: id })).toHaveLength(0);
        // A rejected request leaves nothing behind that blocks the next one
        expect((await requestReturn(id, token, { items: [line] })).status).toBe(200);
      });

      it("closes Medusa's own return route, which checks neither owner nor delivery", async () => {
        const { id } = await createOrder();
        const [item] = await getItems(id);
        await pack(id);
        const option = (await query("shipping_option", ["id"], {}))[0];

        const res = await post("/store/returns", {
          order_id: id,
          items: [{ id: item.id, quantity: 1 }],
          return_shipping: { option_id: option.id },
        });

        expect(res.status).toBe(400);
        expect(res.data.type).toBe("not_allowed");
        expect(await query("return", ["id"], { order_id: id })).toHaveLength(0);
      });
    });

    describe("sold counts", () => {
      const getMetadata = async (id: string) =>
        (await query("product", ["metadata"], { id }))[0].metadata;

      it("counts units of real orders and updates only what changed", async () => {
        const container = getContainer();
        const seeded = await getMetadata(variant.product_id);
        expect(seeded).not.toHaveProperty("soldCount");

        const shipped = await createOrder({ quantity: 2 });
        await createOrder({ quantity: 1 });
        const canceled = await createOrder({ quantity: 4 });
        await createOrder({ variantId: otherVariant.id });
        // Every change saves a new version of the items, which must not be counted again
        await deliver(shipped.id, 2);
        await cancelOrderWorkflow(container).run({ input: { order_id: canceled.id } });

        await updateSoldCounts(container);

        expect(await getMetadata(variant.product_id)).toEqual({ ...seeded, sold_count: 3 });
        expect((await getMetadata(otherVariant.product_id)).sold_count).toBe(1);

        const getUpdateTimes = async () =>
          Object.fromEntries(
            (await query("product", ["id", "updated_at"], {})).map(({ id, updated_at }) => [
              id,
              new Date(updated_at).getTime(),
            ])
          );
        const before = await getUpdateTimes();
        await createOrder({ variantId: otherVariant.id });
        await updateSoldCounts(container);
        const after = await getUpdateTimes();
        expect(Object.keys(after).filter((id) => after[id] !== before[id])).toEqual([
          otherVariant.product_id,
        ]);
      });

      it("goes back to zero when every order is cancelled", async () => {
        const container = getContainer();
        const { id } = await createOrder();
        await updateSoldCounts(container);
        expect((await getMetadata(variant.product_id)).sold_count).toBe(1);

        await cancelOrderWorkflow(container).run({ input: { order_id: id } });
        await updateSoldCounts(container);
        expect((await getMetadata(variant.product_id)).sold_count).toBe(0);
      });
    });
  },
});

import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  beginOrderEditOrderWorkflow,
  cancelOrderWorkflow,
  confirmOrderEditRequestWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  orderEditUpdateItemQuantityWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed from "../../src/migration-scripts/initial-data-seed";
import { FakeSslcommerz } from "../fake-sslcommerz";
import { FakeSteadfast } from "../fake-steadfast";

jest.setTimeout(240 * 1000);

const COURIER_PORT = 25271;
const GATEWAY_PORT = 25272;
const PASSWORD = "supersecret";
const TOKEN = "webhook-token";

const courier = new FakeSteadfast();
const gateway = new FakeSslcommerz();

medusaIntegrationTestRunner({
  env: {
    STEADFAST_API_KEY: "key",
    STEADFAST_SECRET_KEY: "secret",
    STEADFAST_WEBHOOK_TOKEN: TOKEN,
    STEADFAST_BASE_URL: `http://127.0.0.1:${COURIER_PORT}`,
    SSLCOMMERZ_STORE_ID: "teststore",
    SSLCOMMERZ_STORE_PASSWORD: "secret",
    SSLCOMMERZ_BASE_URL: `http://127.0.0.1:${GATEWAY_PORT}`,
    STOREFRONT_URL: "https://shop.example.com",
    BACKEND_PUBLIC_URL: "https://api.example.com",
  },
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let variantId: string;
    let adminToken: string;
    let customerToken: string;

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
    const query = async (entity: string, fields: string[], filters: object) =>
      (
        await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity, fields, filters })
      ).data as any[];

    const placeOrder = async ({
      phone = "+880 1711-000111",
      quantity = 1,
      city = "Dhaka",
      online,
      token,
    }: {
      phone?: string;
      quantity?: number;
      city?: string;
      online?: "safe" | "risky";
      token?: string;
    } = {}) => {
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1, Road 1",
        city,
        province: "BD-13",
        postal_code: "1205",
        country_code: "bd",
        phone,
      };
      const { data } = await post(
        "/store/carts",
        {
          region_id: regionId,
          email: "buyer@example.com",
          shipping_address: address,
          billing_address: address,
          items: [{ variant_id: variantId, quantity }],
        },
        token
      );
      const cartId = data.cart.id;
      const { data: options } = await get(`/store/shipping-options?cart_id=${cartId}`);
      await post(`/store/carts/${cartId}/shipping-methods`, {
        option_id: options.shipping_options[0].id,
      });
      const { data: collection } = await post("/store/payment-collections", { cart_id: cartId });
      await post(
        `/store/payment-collections/${collection.payment_collection.id}/payment-sessions`,
        { provider_id: online ? "pp_sslcommerz_sslcommerz" : "pp_system_default" }
      );
      if (!online) {
        const completed = await post(`/store/carts/${cartId}/complete`);
        return completed.data.order as { id: string; total: number };
      }
      await post(`/store/carts/${cartId}/online-payment`, { country_code: "bd" });
      const { tran_id } = gateway.sessions.at(-1)!;
      gateway.pay(tran_id, { risk_level: online === "risky" ? "1" : "0" });
      const confirmed = await post(`/store/online-payments/${tran_id}/confirm`);
      return { id: confirmed.data.order_id as string, total: 0 };
    };
    const send = (orderId: string, body = {}) =>
      post(`/admin/orders/${orderId}/courier`, body, adminToken);
    const getCourier = async (orderId: string) =>
      (await get(`/admin/orders/${orderId}/courier`, adminToken)).data;
    const getFulfillments = async (orderId: string) =>
      (
        await query(
          "order",
          ["fulfillments.id", "fulfillments.shipped_at", "fulfillments.labels.*"],
          { id: orderId }
        )
      )[0].fulfillments as any[];
    const pack = async (orderId: string, quantity: number) => {
      const [{ items }] = await query("order", ["items.id"], { id: orderId });
      const { result } = await createOrderFulfillmentWorkflow(getContainer()).run({
        input: { order_id: orderId, items: [{ id: items[0].id, quantity }] },
      });
      return result.id;
    };

    beforeAll(async () => {
      await Promise.all([courier.start(COURIER_PORT), gateway.start(GATEWAY_PORT)]);
      const container = getContainer();
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });
      const [key] = await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" });
      publishableKey = key.token;
      const [region] = await container.resolve(Modules.REGION).listRegions({ currency_code: "bdt" });
      regionId = region.id;
      const [product] = await container
        .resolve(Modules.PRODUCT)
        .listProducts({}, { relations: ["variants"], take: 1 });
      variantId = product.variants[0].id;

      const credentials = { email: "staff@example.com", password: PASSWORD };
      const user = await container.resolve(Modules.USER).createUsers({ email: credentials.email });
      const auth = container.resolve(Modules.AUTH);
      const { authIdentity } = await auth.register("emailpass", { body: credentials } as any);
      await auth.updateAuthIdentities({ id: authIdentity!.id, app_metadata: { user_id: user.id } });
      adminToken = (await post("/auth/user/emailpass", credentials)).data.token;

      const customer = { email: "buyer@example.com", password: PASSWORD };
      const registered = await post("/auth/customer/emailpass/register", customer);
      await post("/store/customers", { email: customer.email }, registered.data.token);
      customerToken = (await post("/auth/customer/emailpass", customer)).data.token;
    });
    beforeEach(() => {
      courier.parcels = [];
      courier.mode = "ok";
      gateway.reset();
    });
    afterEach(() => jest.restoreAllMocks());
    afterAll(() => Promise.all([courier.stop(), gateway.stop()]));

    it("books a parcel that collects the unpaid amount and marks the order as shipped", async () => {
      const order = await placeOrder({ quantity: 2 });
      expect(await getCourier(order.id)).toEqual({ is_enabled: true, consignment: null });

      const res = await send(order.id);

      expect(res.status).toBe(200);
      expect(courier.parcels).toEqual([
        expect.objectContaining({
          recipient_name: "Rahim Uddin",
          recipient_phone: "01711000111",
          recipient_address: "House 1, Road 1, Dhaka, 1205",
          cod_amount: order.total,
        }),
      ]);
      const [fulfillment, ...others] = await getFulfillments(order.id);
      expect(others).toEqual([]);
      expect(fulfillment).toMatchObject({
        shipped_at: expect.any(Date),
        labels: [
          expect.objectContaining({
            tracking_number: "TRK1000",
            tracking_url: "https://steadfast.com.bd/tracking",
          }),
        ],
      });
      expect((await getCourier(order.id)).consignment).toMatchObject({
        consignment_id: "1000",
        tracking_code: "TRK1000",
        status: "in_review",
        fulfillment_id: fulfillment.id,
      });
    });

    it("collects nothing for an order that was paid online", async () => {
      const { id } = await placeOrder({ online: "safe" });
      expect((await send(id)).status).toBe(200);
      expect(courier.parcels[0].cod_amount).toBe(0);
    });

    it("collects nothing after a part of an online payment was refunded", async () => {
      const { id } = await placeOrder({ online: "safe" });
      const [order] = await query("order", ["payment_collections.payments.id"], { id });
      const paymentId = order.payment_collections[0].payments[0].id;
      const refunded = await post(`/admin/payments/${paymentId}/refund`, { amount: 100 }, adminToken);
      expect(refunded.status).toBe(200);

      expect((await send(id)).status).toBe(200);
      expect(courier.parcels[0].cod_amount).toBe(0);
    });

    it.each([
      ["cash", undefined],
      ["online", "safe"],
    ] as const)("collects what is unpaid after staff edited an order (%s)", async (_, online) => {
      const { id } = await placeOrder({ online });
      const read = async () =>
        (await query("order", ["total", "items.id", "items.unit_price"], { id }))[0];
      const before = await read();
      const container = getContainer();
      await beginOrderEditOrderWorkflow(container).run({ input: { order_id: id } });
      await orderEditUpdateItemQuantityWorkflow(container).run({
        input: { order_id: id, items: [{ id: before.items[0].id, quantity: 2 }] },
      });
      await confirmOrderEditRequestWorkflow(container).run({ input: { order_id: id } });
      const after = await read();
      expect(Number(after.total)).toBe(Number(before.total) + Number(before.items[0].unit_price));

      expect((await send(id)).status).toBe(200);
      expect(courier.parcels[0].cod_amount).toBe(
        Number(after.total) - (online ? Number(before.total) : 0)
      );
    });

    describe("and a customer who cancels", () => {
      const cancel = (id: string) =>
        post(`/store/customers/me/orders/${id}/cancel`, {}, customerToken);
      const getRefusal = async (id: string) =>
        (await get(`/store/customers/me/orders/${id}/self-service`, customerToken)).data.cancel_refusal;

      it("refuses while the parcel is being booked", async () => {
        const { id } = await placeOrder({ online: "safe", token: customerToken });
        const { courier: client }: any = getContainer().resolve("steadfast");
        const book = client.createParcel.bind(client);
        let canceled: ReturnType<typeof cancel>;
        const slow = jest.spyOn(client, "createParcel").mockImplementation(async (parcel) => {
          canceled = cancel(id);
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return book(parcel);
        });

        const sent = await send(id);
        slow.mockRestore();

        expect(sent.status).toBe(200);
        expect((await canceled!).status).toBe(400);
        expect(gateway.refunds).toEqual([]);
        expect(courier.parcels).toHaveLength(1);
      });

      it("refuses when the courier may have the parcel, and says so in advance", async () => {
        const { id } = await placeOrder({ token: customerToken });
        expect(await getRefusal(id)).toBeNull();
        courier.mode = "answer-lost";
        expect((await send(id)).status).toBe(400);

        expect(await getRefusal(id)).toContain("being prepared for delivery");
        const res = await cancel(id);
        expect(res.status).toBe(400);
        expect(res.data.message).toContain("being prepared for delivery");
      });

      it("books nothing for an order that is being cancelled", async () => {
        const { id } = await placeOrder({ token: customerToken });
        const [canceled, sent] = await Promise.all([cancel(id), send(id)]);
        expect([canceled.status, sent.status].sort()).toEqual([200, 400]);
        expect(courier.parcels).toHaveLength(sent.status === 200 ? 1 : 0);
      });
    });

    it("adds the district when it isn't the city", async () => {
      const { id } = await placeOrder({ city: "Savar" });
      await send(id);
      expect(courier.parcels[0].recipient_address).toBe("House 1, Road 1, Savar, Dhaka, 1205");
    });

    it("doesn't send an order whose payment is held for review", async () => {
      const { id } = await placeOrder({ online: "risky" });
      const res = await send(id);
      expect(res.status).toBe(400);
      expect(res.data.message).toContain("held for review");
      expect(courier.parcels).toEqual([]);
    });

    it("books one parcel for a double click and for later clicks", async () => {
      const { id } = await placeOrder();
      const results = await Promise.all([send(id), send(id), send(id)]);
      results.push(await send(id));
      expect(results.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
      expect(courier.parcels).toHaveLength(1);
      expect(await getFulfillments(id)).toHaveLength(1);
    });

    it("uses the package staff prepared, and refuses a partly packed order", async () => {
      const packed = await placeOrder({ quantity: 2 });
      const fulfillmentId = await pack(packed.id, 2);
      expect((await send(packed.id)).data.consignment.fulfillment_id).toBe(fulfillmentId);
      expect(await getFulfillments(packed.id)).toHaveLength(1);

      const partly = await placeOrder({ quantity: 2 });
      await pack(partly.id, 1);
      const res = await send(partly.id);
      expect(res.status).toBe(400);
      expect(res.data.message).toContain("only a part of it is packed");
      expect(courier.parcels).toHaveLength(1);
    });

    it("explains what is wrong before the courier hears about it", async () => {
      const wrongPhone = await placeOrder({ phone: "12345" });
      expect((await send(wrongPhone.id)).data.message).toContain("11 digits");

      const canceled = await placeOrder();
      await cancelOrderWorkflow(getContainer()).run({ input: { order_id: canceled.id } });
      expect((await send(canceled.id)).data.message).toContain("cancelled");

      const shipped = await placeOrder();
      const fulfillment_id = await pack(shipped.id, 1);
      await createOrderShipmentWorkflow(getContainer()).run({
        input: { order_id: shipped.id, fulfillment_id, items: [] },
      });
      expect((await send(shipped.id)).data.message).toContain("already shipped");

      expect((await send("order_nope")).status).toBe(404);
      expect(courier.parcels).toEqual([]);
    });

    it("can be tried again after the courier refused or was down", async () => {
      const { id } = await placeOrder();
      courier.mode = "refuses";
      expect((await send(id)).data.message).toContain("The phone is blocked.");
      courier.mode = "down";
      expect((await send(id)).data.message).toContain("try again");
      expect((await getFulfillments(id)) ?? []).toHaveLength(0);

      courier.mode = "ok";
      expect((await send(id)).status).toBe(200);
      expect(courier.parcels).toHaveLength(1);
    });

    it("links a parcel whose confirmation got lost instead of booking another", async () => {
      const { id } = await placeOrder();
      courier.mode = "answer-lost";
      expect((await send(id)).status).toBe(400);
      courier.mode = "ok";

      const retry = await send(id);
      expect(retry.status).toBe(400);
      expect(retry.data.message).toContain("already has a parcel");
      const wrong = await send(id, { existing: { consignment_id: "999", tracking_code: "TRK9" } });
      expect(wrong.status).toBe(400);
      const [{ consignment_id, tracking_code }] = courier.parcels;
      const linked = await send(id, {
        existing: { consignment_id: String(consignment_id), tracking_code },
      });

      expect(linked.status).toBe(200);
      expect(courier.parcels).toHaveLength(1);
      expect((await getFulfillments(id))[0].labels[0].tracking_number).toBe(tracking_code);
    });

    it("finishes the shipment later when Medusa failed after the booking", async () => {
      const { id } = await placeOrder();
      const fulfillmentModule: any = getContainer().resolve(Modules.FULFILLMENT);
      const broken = jest
        .spyOn(fulfillmentModule, "updateFulfillment")
        .mockRejectedValue(new Error("Database is down"));
      expect((await send(id)).status).toBe(500);
      broken.mockRestore();
      expect(courier.parcels).toHaveLength(1);

      expect((await send(id)).status).toBe(200);
      expect(courier.parcels).toHaveLength(1);
      const shipped = (await getFulfillments(id)).filter(({ shipped_at }) => shipped_at);
      expect(shipped).toHaveLength(1);
    });

    it("follows the courier's status by notification and by asking", async () => {
      const { id } = await placeOrder();
      await send(id);
      const notify = (body: object, token?: string) => post("/hooks/steadfast", body, token);
      const status = async () => (await getCourier(id)).consignment.status;
      const event = {
        notification_type: "delivery_status",
        consignment_id: 1000,
        invoice: courier.parcels[0].invoice,
        cod_amount: 100,
        updated_at: "2027-01-01 10:00:00",
      };

      expect((await notify({ ...event, status: "delivered" })).status).toBe(401);
      expect((await notify({ ...event, status: "delivered" }, "wrong")).status).toBe(401);
      expect(await status()).toBe("in_review");

      expect((await notify({ ...event, status: "Delivered" }, TOKEN)).status).toBe(200);
      expect(await status()).toBe("delivered");
      expect((await notify({ ...event, status: "pending" }, TOKEN)).status).toBe(200);
      expect(await status()).toBe("delivered");
      const tracking = { notification_type: "tracking_update", consignment_id: 1000 };
      expect((await notify({ ...tracking, tracking_message: "At hub" }, TOKEN)).status).toBe(200);

      courier.parcels[0].status = "partial_delivered";
      const refreshed = await post(`/admin/orders/${id}/courier/refresh`, {}, adminToken);
      expect(refreshed.data.consignment.status).toBe("partial_delivered");
    });

    it("is only for staff", async () => {
      const { id } = await placeOrder();
      expect((await get(`/admin/orders/${id}/courier`)).status).toBe(401);
      expect((await post(`/admin/orders/${id}/courier`)).status).toBe(401);
      expect((await post(`/admin/orders/${id}/courier/refresh`)).status).toBe(401);
    });
  },
});

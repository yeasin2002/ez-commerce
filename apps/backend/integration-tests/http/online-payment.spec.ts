import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  cancelOrderWorkflow,
  capturePaymentWorkflow,
  updateRegionsWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import confirmOnlinePayments from "../../src/jobs/confirm-online-payments";
import seed from "../../src/migration-scripts/initial-data-seed";
import { belongsToSession } from "../../src/modules/sslcommerz/transaction-id";
import enableOnlinePayment from "../../src/scripts/enable-online-payment";
import { FakeSslcommerz } from "../fake-sslcommerz";

jest.setTimeout(240 * 1000);

const PORT = 25261;
const STOREFRONT = "https://shop.example.com";
const PROVIDER = "pp_sslcommerz_sslcommerz";
const PASSWORD = "supersecret";

const gateway = new FakeSslcommerz();

medusaIntegrationTestRunner({
  env: {
    SSLCOMMERZ_STORE_ID: "teststore",
    SSLCOMMERZ_STORE_PASSWORD: "secret",
    SSLCOMMERZ_BASE_URL: `http://127.0.0.1:${PORT}`,
    STOREFRONT_URL: STOREFRONT,
    BACKEND_PUBLIC_URL: "https://api.example.com/",
  },
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let variantId: string;
    let adminToken: string;

    const request = (method: "get" | "post", path: string, body: unknown, token?: string) => {
      const config = {
        headers: {
          "x-publishable-api-key": publishableKey,
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        validateStatus: () => true,
        maxRedirects: 0,
      };
      return method === "get" ? api.get(path, config) : api.post(path, body, config);
    };
    const get = (path: string, token?: string) => request("get", path, undefined, token);
    const post = (path: string, body: unknown = {}, token?: string) =>
      request("post", path, body, token);
    const query = async (entity: string, fields: string[], filters: object) =>
      (
        await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity, fields, filters })
      ).data as any[];
    const sql = (text: string, values: unknown[]) =>
      getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION).raw(text, values as any);
    const waitFor = async (check: () => Promise<boolean>) => {
      const end = Date.now() + 15_000;
      while (Date.now() < end) {
        if (await check()) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error("Timed out");
    };

    const createCustomer = async (email: string) => {
      const registered = await post("/auth/customer/emailpass/register", {
        email,
        password: PASSWORD,
      });
      await post("/store/customers", { email }, registered.data.token);
      const { data } = await post("/auth/customer/emailpass", { email, password: PASSWORD });
      return data.token as string;
    };

    const selectProvider = async (cartId: string, providerId = PROVIDER, data?: object) => {
      const { data: collection } = await post("/store/payment-collections", { cart_id: cartId });
      return post(
        `/store/payment-collections/${collection.payment_collection.id}/payment-sessions`,
        { provider_id: providerId, data }
      );
    };

    /** A cart that is ready to pay */
    const createCart = async ({
      token,
      quantity = 1,
      price,
    }: { token?: string; quantity?: number; price?: number } = {}) => {
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1, Road 1",
        city: "Dhaka",
        province: "BD-13",
        country_code: "bd",
        phone: "+880 1711-000111",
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
      const cartId = data.cart.id as string;
      if (price) {
        await getContainer()
          .resolve(Modules.CART)
          .updateLineItems(data.cart.items[0].id, { unit_price: price } as any);
      }
      const { data: options } = await get(`/store/shipping-options?cart_id=${cartId}`);
      await post(`/store/carts/${cartId}/shipping-methods`, {
        option_id: options.shipping_options[0].id,
      });
      expect((await selectProvider(cartId)).status).toBe(200);
      return cartId;
    };

    const start = (cartId: string, body: object = {}) =>
      post(`/store/carts/${cartId}/online-payment`, { country_code: "bd", ...body });
    /** Opens the payment page and returns its transaction ID */
    const open = async (cartId: string, body?: object) => {
      const { data, status } = await start(cartId, body);
      expect(status).toBe(200);
      const { tran_id } = gateway.sessions.at(-1)!;
      expect(data).toEqual({
        order_id: null,
        redirect_url: `http://gateway.test/${tran_id}`,
        earlier_payment: null,
      });
      return tran_id;
    };
    const confirm = (tranId: string) => post(`/store/online-payments/${tranId}/confirm`);
    /** The gateway's notification, form encoded like the real one */
    const notify = (fields: Record<string, string>) =>
      post("/hooks/sslcommerz/ipn", new URLSearchParams(fields));

    const getOrders = async (cartId: string) =>
      (await query("order_cart", ["order_id"], { cart_id: cartId })).map(({ order_id }) => order_id);
    const getOrder = async (id: string) => (await get(`/store/orders/${id}?fields=+payment_status`)).data.order;
    const getRecord = async (tranId: string) => {
      const { data } = await get("/admin/online-payments?limit=100", adminToken);
      return data.online_payments.find((record: any) => record.tran_id === tranId);
    };
    const refund = (id: string, body = {}) =>
      post(`/admin/online-payments/${id}/refund`, body, adminToken);
    const makeOld = (tranId: string, age: string) =>
      sql(`update online_payment set created_at = now() - interval '${age}' where tran_id = ?`, [
        tranId,
      ]);
    const setStock = async (quantity: number) => {
      const [{ inventory_items }] = await query(
        "product_variant",
        ["inventory_items.inventory_item_id", "inventory_items.inventory.location_levels.*"],
        { id: variantId }
      );
      const [level] = inventory_items[0].inventory.location_levels;
      await getContainer()
        .resolve(Modules.INVENTORY)
        .updateInventoryLevels([
          {
            inventory_item_id: inventory_items[0].inventory_item_id,
            location_id: level.location_id,
            stocked_quantity: Number(level.reserved_quantity) + quantity,
          },
        ]);
    };

    beforeAll(async () => {
      await gateway.start(PORT);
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

      const user = await container.resolve(Modules.USER).createUsers({ email: "staff@example.com" });
      const auth = container.resolve(Modules.AUTH);
      const { authIdentity } = await auth.register("emailpass", {
        body: { email: "staff@example.com", password: PASSWORD },
      } as any);
      await auth.updateAuthIdentities({ id: authIdentity!.id, app_metadata: { user_id: user.id } });
      const { data } = await post("/auth/user/emailpass", {
        email: "staff@example.com",
        password: PASSWORD,
      });
      adminToken = data.token;
    });
    beforeEach(async () => {
      gateway.reset();
      await setStock(100);
    });
    afterEach(() => jest.restoreAllMocks());
    afterAll(() => gateway.stop());

    describe("region setup", () => {
      const listProviders = async () =>
        (await get(`/store/payment-providers?region_id=${regionId}`)).data.payment_providers
          .map(({ id }: { id: string }) => id)
          .sort();

      it("is offered by the seed, and by the script in an existing region, twice in a row", async () => {
        const both = [PROVIDER, "pp_system_default"].sort();
        expect(await listProviders()).toEqual(both);

        await updateRegionsWorkflow(getContainer()).run({
          input: {
            selector: { id: regionId },
            update: { payment_providers: ["pp_system_default"] },
          },
        });
        expect(await listProviders()).toEqual(["pp_system_default"]);
        await enableOnlinePayment({ container: getContainer() });
        await enableOnlinePayment({ container: getContainer() });
        expect(await listProviders()).toEqual(both);
      });
    });

    describe("a normal payment", () => {
      it("creates one captured order from the notification and the customer's return", async () => {
        const cartId = await createCart({ quantity: 2 });
        const tranId = await open(cartId);
        const [cart] = await query("cart", ["total"], { id: cartId });
        expect(gateway.sessions[0]).toMatchObject({
          total_amount: Number(cart.total).toFixed(2),
          currency: "BDT",
          cus_phone: "01711000111",
          ipn_url: "https://api.example.com/hooks/sslcommerz/ipn",
          success_url: `https://api.example.com/hooks/sslcommerz/return/bd/success/${tranId}`,
        });

        const { val_id } = gateway.pay(tranId);
        expect((await notify({ tran_id: tranId, val_id, status: "VALID" })).status).toBe(200);
        const returned = await confirm(tranId);
        expect((await notify({ tran_id: tranId, val_id })).status).toBe(200);

        const orders = await getOrders(cartId);
        expect(orders).toHaveLength(1);
        expect(returned.data).toMatchObject({ status: "completed", order_id: orders[0] });
        const order = await getOrder(orders[0]);
        expect(order.payment_status).toBe("captured");
        const [saved] = await query(
          "order",
          ["summary", "total", "payment_collections.payments.provider_id"],
          { id: orders[0] }
        );
        expect(Number(saved.summary.pending_difference)).toBe(0);
        expect(saved.payment_collections[0].payments).toEqual([
          expect.objectContaining({ provider_id: PROVIDER }),
        ]);
        expect(await getRecord(tranId)).toMatchObject({
          status: "completed",
          order_id: orders[0],
          method: "BKASH-BKash",
        });
      });

      it("creates one order when everything arrives at the same time", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        const { val_id } = gateway.pay(tranId);

        const results = await Promise.all([
          confirm(tranId),
          notify({ tran_id: tranId, val_id }),
          confirm(tranId),
          notify({ tran_id: tranId, val_id }),
          start(cartId),
        ]);

        expect(results.map(({ status }) => status)).toEqual([200, 200, 200, 200, 200]);
        const orders = await getOrders(cartId);
        expect(orders).toHaveLength(1);
        expect(results[4].data.order_id).toBe(orders[0]);
        expect((await getRecord(tranId)).status).toBe("completed");
        expect(gateway.refunds).toEqual([]);
      });

      it("finds the payment by itself when nobody comes back", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId);

        await confirmOnlinePayments(getContainer());
        // Still fresh: the notification may be on its way
        expect(await getOrders(cartId)).toHaveLength(0);
        await makeOld(tranId, "10 minutes");
        await confirmOnlinePayments(getContainer());

        expect(await getOrders(cartId)).toHaveLength(1);
      });

      it("keeps amounts with decimals exact", async () => {
        const cartId = await createCart({ quantity: 3, price: 333.35 });
        const tranId = await open(cartId);
        expect(gateway.sessions[0].total_amount).toMatch(/\.05$/);
        gateway.pay(tranId);

        const { data } = await confirm(tranId);

        expect(data.status).toBe("completed");
        expect((await getOrder(data.order_id)).payment_status).toBe("captured");
      });

      it("sends the browser back to the store, whatever the gateway posts", async () => {
        const path = "/hooks/sslcommerz/return";
        const to = `${STOREFRONT}/bd/checkout/payment/ABC`;
        for (const [res, location] of [
          [await post(`${path}/bd/success/ABC`, new URLSearchParams({ status: "VALID" })), to],
          [await get(`${path}/bd/success/ABC`), to],
          [await post(`${path}/bd/cancel/ABC`), `${to}?result=stopped`],
          [await post(`${path}/..%2Fevil/fail/ABC`), `${to}?result=stopped`],
        ] as const) {
          expect(res.status).toBe(303);
          expect(res.headers.location).toBe(location);
        }
      });
    });

    describe("fraud", () => {
      it("doesn't believe a return or notification without a payment", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);

        expect((await notify({ tran_id: tranId, val_id: "made-up", status: "VALID" })).status).toBe(200);
        expect((await confirm(tranId)).data).toMatchObject({
          status: "pending",
          order_id: null,
          gateway_status: "unknown",
        });
        expect((await post(`/store/carts/${cartId}/complete`)).data.type).not.toBe("order");
        expect(await getOrders(cartId)).toHaveLength(0);

        // The customer can still pay after that
        gateway.pay(tranId);
        expect((await confirm(tranId)).data.status).toBe("completed");
      });

      it("doesn't accept the payment of another cart", async () => {
        const paidCart = await createCart();
        const paidTran = await open(paidCart);
        const { val_id } = gateway.pay(paidTran);

        const cartId = await createCart();
        const tranId = await open(cartId);
        await notify({ tran_id: tranId, val_id });
        // Through the data a browser may send with a payment session
        await selectProvider(cartId, PROVIDER, { tran_id: paidTran, val_id, bank_tran_id: "x" });
        await post(`/store/carts/${cartId}/complete`);

        expect(await getOrders(cartId)).toHaveLength(0);
        expect((await confirm(paidTran)).data.status).toBe("completed");
      });

      it.each([
        ["amount", { amount: "10.00", currency_amount: "10.00" }],
        ["currency", { currency_type: "USD" }],
      ])("holds a payment with another %s for a refund", async (_, overrides) => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId, overrides);

        expect((await confirm(tranId)).data.status).toBe("needs_refund");

        expect(await getOrders(cartId)).toHaveLength(0);
        expect((await getRecord(tranId)).issue).toContain("but we asked for");
      });

      it("ignores unknown transactions and bad input", async () => {
        expect((await confirm("nope")).status).toBe(404);
        expect((await notify({ tran_id: "nope" })).status).toBe(404);
        expect((await notify({})).status).toBe(400);
        const cartId = await createCart();
        const res = await post(`/store/carts/${cartId}/online-payment`, { country_code: "../x" });
        expect(res.status).toBe(400);
        expect((await start("cart_nope")).status).toBe(404);
      });

      it("tells staff that payments are only tests", async () => {
        const { data } = await get("/admin/online-payments", adminToken);
        expect(data).toMatchObject({ is_enabled: true, is_test_mode: true });
      });

      it("shows payments and refunds only to staff", async () => {
        expect((await get("/admin/online-payments")).status).toBe(401);
        expect((await post("/admin/online-payments/x/refund")).status).toBe(401);
      });
    });

    describe("payments that can't become an order", () => {
      const expectRefundOnce = async (tranId: string) => {
        const record = await getRecord(tranId);
        const { data: notifications } = await get("/admin/notifications?limit=100", adminToken);
        expect(
          notifications.notifications.filter((n: any) => n.data?.description?.includes(tranId))
        ).toHaveLength(1);

        const res = await refund(record.id);
        expect(res.status).toBe(200);
        expect(res.data.online_payment.status).toBe("refunded");
        expect(gateway.refunds).toEqual([
          expect.objectContaining({ refund_amount: Number(record.paid_amount).toFixed(2) }),
        ]);
        expect((await refund(record.id)).status).toBe(400);
        expect(gateway.refunds).toHaveLength(1);
      };

      it("records a cart that changed while the customer paid", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        const [cart] = await query("cart", ["items.id"], { id: cartId });
        await post(`/store/carts/${cartId}/line-items/${cart.items[0].id}`, { quantity: 2 });
        gateway.pay(tranId);

        expect((await confirm(tranId)).data).toMatchObject({ status: "needs_refund", order_id: null });

        expect(await getOrders(cartId)).toHaveLength(0);
        expect((await getRecord(tranId)).issue).toContain("changed the cart");
        await expectRefundOnce(tranId);
        // The customer can pay for the new cart
        await selectProvider(cartId);
        gateway.pay(await open(cartId, { pay_again: true }));
      });

      it("records an item that sold out while the customer paid", async () => {
        const cartId = await createCart({ quantity: 2 });
        const tranId = await open(cartId);
        await setStock(1);
        gateway.pay(tranId);

        expect((await confirm(tranId)).data.status).toBe("needs_refund");

        expect(await getOrders(cartId)).toHaveLength(0);
        expect((await getRecord(tranId)).issue).toMatch(/stock|inventory/i);
        await expectRefundOnce(tranId);
      });

      it("keeps one order when the customer pays twice", async () => {
        const cartId = await createCart();
        const first = await open(cartId);
        const second = await open(cartId);
        gateway.pay(first);
        gateway.pay(second);

        const results = await Promise.all([confirm(first), confirm(second)]);

        expect(results.map(({ data }) => data.status).sort()).toEqual(["completed", "needs_refund"]);
        expect(await getOrders(cartId)).toHaveLength(1);
        await expectRefundOnce(results[0].data.status === "needs_refund" ? first : second);
      });

      it("records a payment for a cart that was ordered with cash", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        await selectProvider(cartId, "pp_system_default");
        expect((await post(`/store/carts/${cartId}/complete`)).data.type).toBe("order");
        gateway.pay(tranId);

        expect((await confirm(tranId)).data).toMatchObject({ status: "needs_refund", order_id: null });
        expect(await getOrders(cartId)).toHaveLength(1);
        await expectRefundOnce(tranId);
      });

      it("doesn't refund twice when the answer of the gateway got lost", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId, { amount: "20.00", currency_amount: "20.00" });
        await confirm(tranId);
        const { id } = await getRecord(tranId);

        gateway.refundAnswer = "failed";
        const refused = await refund(id);
        expect(refused.status).toBe(400);
        expect(refused.data.message).toContain("Low balance");
        gateway.refundAnswer = "timeout";
        expect((await refund(id)).status).toBeGreaterThanOrEqual(400);
        gateway.refundAnswer = "success";
        expect((await refund(id)).status).toBe(200);
        expect(gateway.refunds).toHaveLength(1);
      });

      describe("and is never spent on one later", () => {
        const complete = (cartId: string) => post(`/store/carts/${cartId}/complete`);
        const soldOut = async () => {
          const cartId = await createCart({ quantity: 2 });
          const tranId = await open(cartId);
          await setStock(1);
          gateway.pay(tranId);
          expect((await confirm(tranId)).data.status).toBe("needs_refund");
          await setStock(100);
          return { cartId, tranId, id: (await getRecord(tranId)).id as string };
        };

        it("before the refund", async () => {
          const { cartId, id } = await soldOut();
          expect((await complete(cartId)).data.type).not.toBe("order");
          expect((await refund(id)).data.online_payment.status).toBe("refunded");
          expect(await getOrders(cartId)).toHaveLength(0);
          expect(gateway.refunds).toHaveLength(1);
        });

        it("after the refund, but the cart can be paid again", async () => {
          const { cartId, id } = await soldOut();
          await refund(id);
          expect((await complete(cartId)).data.type).not.toBe("order");
          expect(await getOrders(cartId)).toHaveLength(0);

          await selectProvider(cartId);
          const next = await open(cartId, { pay_again: true });
          gateway.pay(next);
          expect((await confirm(next)).data.status).toBe("completed");
        });

        it("during the refund", async () => {
          const { cartId, id } = await soldOut();
          await Promise.all([complete(cartId), refund(id), complete(cartId)]);
          expect(await getOrders(cartId)).toHaveLength(0);
          expect(gateway.refunds).toHaveLength(1);
        });

        it("unless the customer places the order just before we give up", async () => {
          const cartId = await createCart({ quantity: 2 });
          const tranId = await open(cartId);
          await setStock(1);
          gateway.pay(tranId);
          const engine: any = getContainer().resolve(Modules.WORKFLOW_ENGINE);
          const run = engine.run.bind(engine);
          const spy = jest.spyOn(engine, "run").mockImplementationOnce(async (...args) => {
            const failed = await run(...args);
            await setStock(100);
            expect((await complete(cartId)).data.type).toBe("order");
            return failed;
          });

          const { data } = await confirm(tranId);
          spy.mockRestore();

          expect(data).toMatchObject({
            status: "completed",
            order_id: (await getOrders(cartId))[0],
          });
        });

        it.each(["failed", "timeout"] as const)("when Medusa's own refund had no luck (%s)", async (answer) => {
          const cartId = await createCart();
          const tranId = await open(cartId);
          gateway.pay(tranId);
          gateway.refundAnswer = answer;
          const broken = jest
            .spyOn(getContainer().resolve(Modules.ORDER) as any, "addOrderTransactions")
            .mockRejectedValue(new Error("Database is down"));
          expect((await confirm(tranId)).data.status).toBe("needs_refund");
          broken.mockRestore();
          gateway.refundAnswer = "success";

          expect((await complete(cartId)).data.type).not.toBe("order");
          expect(await getOrders(cartId)).toHaveLength(0);
          expect((await refund((await getRecord(tranId)).id)).status).toBe(200);
          expect(gateway.refunds).toHaveLength(1);
        });

        it("and isn't refunded when it paid for an order after all", async () => {
          const cartId = await createCart();
          const tranId = await open(cartId);
          gateway.pay(tranId);
          const { order_id } = (await confirm(tranId)).data;
          await sql(
            "update online_payment set status = 'needs_refund', order_id = null where tran_id = ?",
            [tranId]
          );

          const res = await refund((await getRecord(tranId)).id);

          expect(res.data.online_payment).toMatchObject({ status: "completed", order_id });
          expect(gateway.refunds).toEqual([]);
        });
      });

      it("tells a customer who wants to pay again that the first payment arrived", async () => {
        const cartId = await createCart();
        const first = await open(cartId);
        gateway.pay(first);
        await selectProvider(cartId);

        const second = await start(cartId);

        expect(second.data).toEqual({
          order_id: null,
          redirect_url: null,
          earlier_payment: "needs_refund",
        });
        expect(gateway.sessions).toHaveLength(1);
        expect((await getRecord(first)).status).toBe("needs_refund");
        // Now they know, and may decide to pay again
        await open(cartId, { pay_again: true });
      });

      it("lets staff note a refund they made in the SSLCommerz panel", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId, { amount: "20.00", currency_amount: "20.00" });
        await confirm(tranId);

        const res = await refund((await getRecord(tranId)).id, { already_refunded: true });

        expect(res.data.online_payment.status).toBe("refunded");
        expect(gateway.refunds).toHaveLength(0);
      });
    });

    describe("problems with the gateway", () => {
      it("tries again after an outage, and never loses the payment", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId);

        gateway.isDown = true;
        expect((await confirm(tranId)).status).toBe(500);
        await makeOld(tranId, "10 minutes");
        await confirmOnlinePayments(getContainer());
        expect((await getRecord(tranId)).status).toBe("pending");

        gateway.isDown = false;
        await confirmOnlinePayments(getContainer());
        expect((await getRecord(tranId)).status).toBe("completed");
        expect(await getOrders(cartId)).toHaveLength(1);
      });

      it("doesn't take a second payment while the first one waits for its order", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId);
        const broken = jest
          .spyOn(getContainer().resolve(Modules.ORDER) as any, "createOrders")
          .mockRejectedValue(new Error("Database is down"));

        expect((await confirm(tranId)).data.status).toBe("paid");
        const second = await start(cartId);
        broken.mockRestore();

        expect(second.status).toBe(400);
        expect(second.data.message).toContain("Please don't pay again");
        const later = await start(cartId);
        expect(later.data).toMatchObject({ order_id: expect.any(String), redirect_url: null });
        expect(gateway.sessions).toHaveLength(1);
      });

      it("keeps trying for an hour, however often the customer asks", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId);
        await makeOld(tranId, "10 minutes");
        const broken = jest
          .spyOn(getContainer().resolve(Modules.ORDER) as any, "createOrders")
          .mockRejectedValue(new Error("Database is down"));
        const statuses: string[] = [];
        for (let i = 0; i < 8; i++) statuses.push((await confirm(tranId)).data.status);
        for (let i = 0; i < 5; i++) await confirmOnlinePayments(getContainer());
        statuses.push((await getRecord(tranId)).status);
        await confirmOnlinePayments(getContainer());
        broken.mockRestore();

        expect(statuses).toEqual(Array(9).fill("paid"));
        expect((await getRecord(tranId)).status).toBe("needs_refund");
      });

      it("checks paid ones first, and then those it checked longest ago", async () => {
        await sql("delete from online_payment", []);
        const service: any = getContainer().resolve("online_payment");
        const list = service.listOnlinePayments.bind(service);
        // Room for two of each kind in one run
        const spy = jest
          .spyOn(service, "listOnlinePayments")
          .mockImplementation((filters, options: any) =>
            list(filters, options?.take ? { ...options, take: 2 } : options)
          );
        const tranIds: string[] = [];
        for (const minutes of [50, 40, 30, 20]) {
          const tranId = await open(await createCart());
          await sql(
            `update online_payment set created_at = now() - interval '${minutes} minutes',
              updated_at = now() - interval '${minutes} minutes' where tran_id = ?`,
            [tranId]
          );
          tranIds.push(tranId);
        }
        const [, , waiting, paid] = tranIds;
        gateway.pay(waiting);
        gateway.pay(paid);
        await sql("update online_payment set status = 'paid' where tran_id = ?", [paid]);

        await confirmOnlinePayments(getContainer());
        const first = [await getRecord(waiting), await getRecord(paid)];
        await confirmOnlinePayments(getContainer());
        spy.mockRestore();

        expect(first.map(({ status }) => status)).toEqual(["pending", "completed"]);
        expect((await getRecord(waiting)).status).toBe("completed");
      });

      it("explains that the payment page is down, and keeps the cart", async () => {
        const cartId = await createCart();
        gateway.isDown = true;
        const res = await start(cartId);
        expect(res.status).toBe(500);
        gateway.isDown = false;
        gateway.pay(await open(cartId));
      });

      it("accepts a second try on the same payment page, and expires unpaid ones", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId, { status: "FAILED" });
        expect((await confirm(tranId)).data).toMatchObject({
          status: "pending",
          gateway_status: "failed",
        });

        await makeOld(tranId, "7 hours");
        await confirmOnlinePayments(getContainer());
        expect((await getRecord(tranId)).status).toBe("expired");

        gateway.pay(tranId);
        expect((await confirm(tranId)).data.status).toBe("completed");
      });
    });

    describe("limits", () => {
      it("refuses other currencies and amounts the gateway doesn't take", async () => {
        const provider = (amount: number, currency_code: string) =>
          getContainer()
            .resolve(Modules.PAYMENT)
            .createPaymentCollections({ amount, currency_code })
            .then((collection) =>
              getContainer().resolve(Modules.PAYMENT).createPaymentSession(collection.id, {
                provider_id: PROVIDER,
                amount,
                currency_code,
                data: {},
              })
            );

        await expect(provider(100, "usd")).rejects.toThrow("Online payment works for");
        await expect(provider(9.99, "bdt")).rejects.toThrow("Online payment works for");
        await expect(provider(500_000.01, "bdt")).rejects.toThrow("Online payment works for");
        const session = await provider(10, "bdt");
        expect(belongsToSession("x".repeat(30), session.id)).toBe(false);
      });

      it("doesn't open a payment page for an unfinished checkout", async () => {
        const cartId = await createCart();
        await selectProvider(cartId, "pp_system_default");
        expect((await start(cartId)).status).toBe(400);
        expect(gateway.sessions).toHaveLength(0);
      });
    });

    describe("after the order", () => {
      const placeOrder = async (options: { token?: string; risk?: string } = {}) => {
        const cartId = await createCart(options);
        const tranId = await open(cartId);
        gateway.pay(tranId, { risk_level: options.risk ?? "0" });
        const { data } = await confirm(tranId);
        expect(data.status).toBe("completed");
        const [{ payment_collections }] = await query(
          "order",
          ["payment_collections.payments.id", "payment_collections.payments.amount"],
          { id: data.order_id }
        );
        const [payment] = payment_collections[0].payments;
        return {
          id: data.order_id as string,
          tranId,
          paymentId: payment.id as string,
          amount: Number(payment.amount),
        };
      };
      const cancelAsCustomer = (id: string, token: string) =>
        post(`/store/customers/me/orders/${id}/cancel`, {}, token);

      it("refunds parts of a payment from the admin", async () => {
        const { paymentId, amount } = await placeOrder();

        for (const part of [10.5, 20]) {
          const res = await post(`/admin/payments/${paymentId}/refund`, { amount: part }, adminToken);
          expect(res.status).toBe(200);
        }
        const tooMuch = await post(`/admin/payments/${paymentId}/refund`, { amount }, adminToken);
        expect(tooMuch.status).toBe(400);
        expect(gateway.refunds.map(({ refund_amount }) => refund_amount)).toEqual(["10.50", "20.00"]);
      });

      const refundPart = (paymentId: string, amount: number) =>
        post(`/admin/payments/${paymentId}/refund`, { amount }, adminToken);

      it("sends a refund once when its answer got lost, but two equal refunds twice", async () => {
        const { paymentId } = await placeOrder();
        gateway.refundAnswer = "timeout";
        const lost = await refundPart(paymentId, 100);
        expect(lost.data.message).toContain("may or may not have been made");
        gateway.refundAnswer = "success";

        expect((await refundPart(paymentId, 100)).status).toBe(200);
        expect(gateway.refunds).toHaveLength(1);
        expect((await refundPart(paymentId, 100)).status).toBe(200);
        expect(gateway.refunds).toHaveLength(2);

        const both = await Promise.all([refundPart(paymentId, 50), refundPart(paymentId, 50)]);
        expect(both.map(({ status }) => status)).toEqual([200, 200]);
        expect(gateway.refunds).toHaveLength(4);
      });

      it.each([
        [100, 50],
        [50, 100],
      ])("sends a lost refund of %d once when %d was refunded in between", async (lost, other) => {
        const { paymentId } = await placeOrder();
        const sent = () => gateway.refunds.map(({ refund_amount }) => Number(refund_amount));
        gateway.refundAnswer = "timeout";
        expect((await refundPart(paymentId, lost)).status).toBeGreaterThanOrEqual(400);
        gateway.refundAnswer = "success";

        expect((await refundPart(paymentId, other)).status).toBe(200);
        expect((await refundPart(paymentId, lost)).status).toBe(200);
        expect(sent()).toEqual([lost, other]);

        // Both amounts once more, on purpose
        expect((await refundPart(paymentId, other)).status).toBe(200);
        expect((await refundPart(paymentId, lost)).status).toBe(200);
        expect(sent()).toEqual([lost, other, other, lost]);
      });

      it("never records a refund that wasn't sent when two run at the same time", async () => {
        const { paymentId } = await placeOrder();
        const paymentModule = getContainer().resolve(Modules.PAYMENT);
        const run = () => paymentModule.refundPayment({ payment_id: paymentId, amount: 100 });

        const results = await Promise.allSettled([run(), run()]);

        const succeeded = results.filter(({ status }) => status === "fulfilled");
        expect(gateway.refunds).toHaveLength(succeeded.length);
      });

      it("doesn't refund a cancelled order twice when the answer got lost", async () => {
        const token = await createCustomer("cancel-lost@example.com");
        const { id, tranId } = await placeOrder({ token });
        gateway.refundAnswer = "timeout";
        await cancelAsCustomer(id, token);
        await waitFor(async () => (await getRecord(tranId)).status === "needs_refund");
        const record = await getRecord(tranId);
        expect(record.issue).toContain("may or may not");

        gateway.refundAnswer = "success";
        expect((await refund(record.id)).status).toBe(200);
        expect(gateway.refunds).toHaveLength(1);
        const [order] = await query("order", ["summary"], { id });
        expect(Number(order.summary.transaction_total)).toBe(0);
      });

      it("holds a risky payment until staff capture it", async () => {
        const token = await createCustomer("risky@example.com");
        const { id, paymentId } = await placeOrder({ token, risk: "1" });
        const status = async () =>
          (await get(`/admin/orders/${id}?fields=payment_status`, adminToken)).data.order
            .payment_status;
        expect(await status()).toBe("authorized");
        // A customer can't undo a payment that is being checked
        expect((await cancelAsCustomer(id, token)).status).toBe(400);

        await capturePaymentWorkflow(getContainer()).run({ input: { payment_id: paymentId } });

        expect(await status()).toBe("captured");
        expect(gateway.refunds).toEqual([]);
      });

      it("refunds a risky payment when staff cancel the order", async () => {
        const { id, tranId, amount } = await placeOrder({ risk: "1" });

        await cancelOrderWorkflow(getContainer()).run({ input: { order_id: id } });

        expect(gateway.refunds).toEqual([
          expect.objectContaining({ refund_amount: amount.toFixed(2) }),
        ]);
        await waitFor(async () => (await getRecord(tranId)).status === "refunded");
      });

      it("refunds the money when a customer cancels a paid order", async () => {
        const token = await createCustomer("cancel-paid@example.com");
        const { id, tranId, amount } = await placeOrder({ token });

        const res = await cancelAsCustomer(id, token);

        expect(res.status).toBe(200);
        expect(res.data.refund).toEqual({ refunded: amount, due: 0 });
        expect(gateway.refunds).toEqual([
          expect.objectContaining({ refund_amount: amount.toFixed(2) }),
        ]);
        const [order] = await query("order", ["status", "metadata"], { id });
        expect(order.status).toBe("canceled");
        expect(order.metadata?.refund_due).toBeUndefined();
        await waitFor(async () => (await getRecord(tranId)).status === "refunded");
        expect((await cancelAsCustomer(id, token)).status).toBe(400);
        expect(gateway.refunds).toHaveLength(1);
      });

      it.each([
        ["captured", "0"],
        ["held", "1"],
      ])("lets staff finish the refund of a cancelled order (%s)", async (_, risk) => {
        const token = await createCustomer(`cancel-refused-${risk}@example.com`);
        const { id, tranId, amount } = await placeOrder({ token, risk });
        gateway.refundAnswer = "failed";

        if (risk === "0") {
          const res = await cancelAsCustomer(id, token);
          expect(res.data.refund).toEqual({ refunded: 0, due: amount });
        } else {
          await cancelOrderWorkflow(getContainer()).run({ input: { order_id: id } });
        }
        await waitFor(async () => (await getRecord(tranId)).status === "needs_refund");
        const record = await getRecord(tranId);
        const refused = await refund(record.id);
        expect(refused.status).toBe(400);
        expect(refused.data.message).toContain("SSLCommerz refused the refund: Low balance");
        expect((await getRecord(tranId)).status).toBe("needs_refund");

        gateway.refundAnswer = "success";
        expect((await refund(record.id)).status).toBe(200);
        expect(gateway.refunds).toEqual([
          expect.objectContaining({ refund_amount: amount.toFixed(2) }),
        ]);
        expect((await getRecord(tranId)).status).toBe("refunded");
      });

      it("gives the money back once when the last step of the order fails", async () => {
        const cartId = await createCart();
        const tranId = await open(cartId);
        gateway.pay(tranId);
        const orderModule: any = getContainer().resolve(Modules.ORDER);
        const broken = jest
          .spyOn(orderModule, "addOrderTransactions")
          .mockRejectedValue(new Error("Database is down"));

        const { data } = await confirm(tranId);
        broken.mockRestore();

        expect(data).toMatchObject({ status: "refunded", order_id: null });
        expect(await getOrders(cartId)).toHaveLength(0);
        expect(gateway.refunds).toHaveLength(1);
      });
    });
  },
});

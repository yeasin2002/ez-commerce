import { Modules } from "@medusajs/framework/utils";
import {
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  requestOrderTransferWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import seed from "../../src/migration-scripts/initial-data-seed";

jest.setTimeout(240 * 1000);

const DHAKA = "BD-13";
const CHATTOGRAM = "BD-10";
const PHONE = "+8801700000000";
const PASSWORD = "supersecret";

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let variantId: string;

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

    const login = async (email: string, password = PASSWORD) =>
      post("/auth/customer/emailpass", { email, password });

    const createCustomer = async (email: string) => {
      const registered = await post("/auth/customer/emailpass/register", {
        email,
        password: PASSWORD,
      });
      const created = await post("/store/customers", { email }, registered.data.token);
      expect(created.status).toBe(200);
      return (await login(email)).data.token as string;
    };

    const address = (province: string) => ({
      first_name: "Rahim",
      last_name: "Uddin",
      address_1: "House 1, Road 1",
      address_2: "Flat 2B",
      city: "Test City",
      province,
      country_code: "bd",
      phone: PHONE,
    });

    const createCart = async (province: string, token?: string) => {
      const { data } = await post("/store/carts", { region_id: regionId }, token);
      const path = `/store/carts/${data.cart.id}`;
      await post(`${path}/line-items`, { variant_id: variantId, quantity: 1 }, token);
      const updated = await post(
        path,
        {
          email: "buyer@example.com",
          shipping_address: address(province),
          billing_address: address(province),
        },
        token
      );
      expect(updated.status).toBe(200);
      return data.cart.id as string;
    };

    const listOptions = async (cartId: string) => {
      const { data } = await get(`/store/shipping-options?cart_id=${cartId}`);
      return data.shipping_options as { id: string; amount: number }[];
    };
    const amounts = (options: { amount: number }[]) =>
      options.map((o) => o.amount).sort((a, b) => a - b);

    const createOrder = async (token?: string) => {
      const cartId = await createCart(DHAKA, token);
      const [option] = await listOptions(cartId);
      await post(`/store/carts/${cartId}/shipping-methods`, { option_id: option.id }, token);
      const { data } = await post("/store/payment-collections", { cart_id: cartId }, token);
      await post(
        `/store/payment-collections/${data.payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" },
        token
      );
      const completed = await post(`/store/carts/${cartId}/complete`, {}, token);
      expect(completed.data.type).toBe("order");
      return completed.data.order.id as string;
    };

    beforeAll(async () => {
      const container = getContainer();
      // `medusa db:migrate` creates this one through a core migration script
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });

      const [key] = await container
        .resolve(Modules.API_KEY)
        .listApiKeys({ type: "publishable" });
      publishableKey = key.token;
      const [region] = await container
        .resolve(Modules.REGION)
        .listRegions({ currency_code: "bdt" });
      regionId = region.id;
      const [variant] = await container.resolve(Modules.PRODUCT).listProductVariants({});
      variantId = variant.id;
    });

    describe("order privacy", () => {
      const expectUnknown = async (orderId: string, query = "", token?: string) => {
        const unknownId = "order_unknown";
        const unknown = await get(`/store/orders/${unknownId}${query}`, token);
        const res = await get(`/store/orders/${orderId}${query}`, token);

        expect(res.status).toBe(404);
        expect(JSON.stringify(res.data).replaceAll(orderId, unknownId)).toBe(
          JSON.stringify(unknown.data)
        );
      };

      it("shows an account order only to its owner", async () => {
        const owner = await createCustomer("owner@example.com");
        const other = await createCustomer("other@example.com");
        const orderId = await createOrder(owner);

        const own = await get(`/store/orders/${orderId}`, owner);
        expect(own.status).toBe(200);
        expect(own.data.order.shipping_address.phone).toBe(PHONE);

        await expectUnknown(orderId);
        await expectUnknown(orderId, "", other);
        await expectUnknown(orderId, "?fields=id", other);
        await expectUnknown(orderId, "?fields=*shipping_address");
      });

      it("masks contact details of a guest order", async () => {
        const orderId = await createOrder();
        const other = await createCustomer("other@example.com");

        for (const token of [undefined, other]) {
          const { status, data } = await get(`/store/orders/${orderId}`, token);
          expect(status).toBe(200);
          for (const a of [data.order.shipping_address, data.order.billing_address]) {
            expect(a).toMatchObject({
              first_name: "Rahim",
              last_name: "Uddin",
              city: "Test City",
              province: DHAKA,
              country_code: "bd",
              phone: "***",
              address_1: "***",
              address_2: "***",
            });
          }
          expect(data.order.items).toHaveLength(1);
        }
      });

      it.each([
        "*shipping_address,*billing_address",
        "+shipping_address.phone,shipping_address.address_1",
        "shipping_address",
        "*customer,*customer.addresses,*customer.orders,*customer.orders.shipping_address",
        "customer",
        "*cart,*cart.shipping_address",
        "cart.id",
        "*payment_collections.cart,payment_collections.cart",
        "*payment_collections.payment_sessions",
        "*fulfillments.delivery_address",
        "*shipping_address.customer",
        "+discount_subtotal,+canceled_at,*fulfillments,*fulfillments.labels,fulfillments.labels.tracking_number",
      ])("doesn't leak guest contact details through fields=%s", async (fields) => {
        const orderId = await createOrder();
        const res = await get(`/store/orders/${orderId}?fields=${encodeURIComponent(fields)}`);

        const body = JSON.stringify(res.data);
        expect(body).not.toContain(PHONE);
        expect(body).not.toContain("House 1");
        expect(body).not.toContain("Flat 2B");
        expect(body).not.toContain("cart_");
        expect(res.data.order?.customer).toBeUndefined();
      });

      it("keeps the fields the storefront selects", async () => {
        const orderId = await createOrder();
        const { status, data } = await get(
          `/store/orders/${orderId}?fields=*payment_collections.payments,*items,*items.metadata,*items.variant,*items.product`
        );

        expect(status).toBe(200);
        expect(data.order.total).toBeGreaterThan(0);
        expect(data.order.items[0].variant.id).toBe(variantId);
        expect(data.order.items[0].product.id).toBeDefined();
        const [payment] = data.order.payment_collections[0].payments;
        expect(payment.provider_id).toBe("pp_system_default");
        expect(payment.data).toBeUndefined();
      });

      it("applies the account rule once a guest order is claimed", async () => {
        const orderId = await createOrder();
        const claimer = await createCustomer("claimer@example.com");
        const path = `/store/orders/${orderId}/transfer`;

        const requested = await post(`${path}/request`, {}, claimer);
        expect(requested.status).toBe(200);
        expect(requested.data.order.id).toBe(orderId);
        expect(JSON.stringify(requested.data)).not.toContain(PHONE);

        const [change] = await getContainer()
          .resolve(Modules.ORDER)
          .listOrderChanges({ order_id: orderId }, { relations: ["actions"] });
        const token = change.actions
          .map((action) => action.details?.token)
          .find(Boolean);

        const accepted = await post(`${path}/accept`, { token });
        expect(accepted.status).toBe(200);

        await expectUnknown(orderId);
        const own = await get(`/store/orders/${orderId}`, claimer);
        expect(own.status).toBe(200);
        expect(own.data.order.shipping_address.phone).toBe(PHONE);
      });

      it("doesn't reveal an account order through a transfer request", async () => {
        const owner = await createCustomer("owner@example.com");
        const other = await createCustomer("other@example.com");
        const orderId = await createOrder(owner);

        // Medusa refuses this since 2.24.2
        const requested = await post(`/store/orders/${orderId}/transfer/request`, {}, other);
        expect(requested.status).toBe(400);
        expect(requested.data).toEqual({ type: "not_allowed", message: expect.any(String) });
        expect(requested.data.message).not.toContain("@");

        // An admin can still start one, and the receiving customer can cancel it
        const { data } = await get("/store/customers/me", other);
        await requestOrderTransferWorkflow(getContainer()).run({
          input: { order_id: orderId, customer_id: data.customer.id, logged_in_user: "user_test" },
        });
        const cancelled = await post(`/store/orders/${orderId}/transfer/cancel`, {}, other);
        expect(cancelled.status).toBe(200);
        expect(cancelled.data).toEqual({ order: { id: orderId } });
      });
    });

    // Medusa drops a field that isn't on the route's list without an error. The fields values are
    // the ones the storefront sends, so a dropped field fails here first.
    describe("fields the storefront reads", () => {
      it("returns the cart fields", async () => {
        const token = await createCustomer("cart-fields@example.com");
        const cartId = await createCart(DHAKA, token);
        const [option] = await listOptions(cartId);
        await post(`/store/carts/${cartId}/shipping-methods`, { option_id: option.id }, token);
        await post("/store/payment-collections", { cart_id: cartId }, token);

        // retrieveCart in src/lib/data/cart.ts
        const { data } = await get(
          `/store/carts/${cartId}?fields=*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, %2Bitems.total, *promotions, %2Bshipping_methods.name, %2Bcustomer.has_account`,
          token
        );

        expect(data.cart).toMatchObject({
          email: "buyer@example.com",
          customer: { has_account: true },
          region: { id: regionId, countries: [expect.objectContaining({ iso_2: "bd" })] },
          promotions: [],
          shipping_address: { province: DHAKA, phone: PHONE },
          shipping_methods: [{ name: expect.any(String), amount: option.amount }],
          payment_collection: { payment_sessions: [] },
          item_subtotal: expect.any(Number),
          discount_total: 0,
          shipping_total: option.amount,
          total: expect.any(Number),
        });
        expect(data.cart.items[0]).toMatchObject({
          variant_id: variantId,
          quantity: 1,
          product_title: expect.any(String),
          unit_price: expect.any(Number),
          total: expect.any(Number),
          product: { id: expect.any(String), handle: expect.any(String) },
          variant: { id: variantId, title: expect.any(String) },
        });
        expect(data.cart.items[0]).toHaveProperty("thumbnail");
      });

      it("returns the order fields, with tracking numbers", async () => {
        const token = await createCustomer("order-fields@example.com");
        const orderId = await createOrder(token);
        const container = getContainer();
        const order = await container
          .resolve(Modules.ORDER)
          .retrieveOrder(orderId, { relations: ["items"] });
        const items = order.items!.map(({ id }) => ({ id, quantity: 1 }));
        const { result: fulfillment } = await createOrderFulfillmentWorkflow(container).run({
          input: { order_id: orderId, items },
        });
        const label = {
          tracking_number: "TRACK-1",
          tracking_url: "https://example.com/TRACK-1",
          label_url: "https://example.com/label",
        };
        await createOrderShipmentWorkflow(container).run({
          input: { order_id: orderId, fulfillment_id: fulfillment.id, items, labels: [label] },
        });

        // ORDER_FIELDS in the order details page
        const details = await get(
          `/store/orders?id=${orderId}&order=-created_at&fields=%2Bitem_subtotal,%2Bshipping_subtotal,%2Bdiscount_subtotal,%2Btax_total,%2Bcanceled_at,*items,*shipping_address,*billing_address,*shipping_methods,*fulfillments,*fulfillments.labels`,
          token
        );
        expect(details.data.orders).toHaveLength(1);
        expect(details.data.orders[0]).toMatchObject({
          id: orderId,
          total: expect.any(Number),
          item_subtotal: expect.any(Number),
          shipping_subtotal: expect.any(Number),
          discount_subtotal: 0,
          tax_total: expect.any(Number),
          canceled_at: null,
          payment_status: expect.any(String),
          fulfillment_status: "shipped",
          items: [{ variant_id: variantId, quantity: 1, total: expect.any(Number) }],
          shipping_address: { phone: PHONE },
          billing_address: { phone: PHONE },
          shipping_methods: [{ name: expect.any(String) }],
          fulfillments: [
            {
              canceled_at: null,
              labels: [
                {
                  id: expect.any(String),
                  tracking_number: label.tracking_number,
                  tracking_url: label.tracking_url,
                },
              ],
            },
          ],
        });

        // listOrders in src/lib/data/orders.ts
        const list = await get(
          "/store/orders?limit=10&offset=0&order=-created_at&fields=*items,%2Bitems.metadata,*items.variant,*items.product",
          token
        );
        expect(list.data.orders[0]).toMatchObject({
          id: orderId,
          display_id: expect.any(Number),
          total: expect.any(Number),
          items: [{ product: { id: expect.any(String) }, variant: { id: variantId } }],
        });

        // The label also carries a link to the printable address label
        const guestOrderId = await createOrder();
        const guest = await get(
          `/store/orders/${guestOrderId}?fields=*fulfillments,*fulfillments.labels`
        );
        expect(JSON.stringify(guest.data)).not.toContain("labels");
      });

      it("returns the customer fields", async () => {
        const token = await createCustomer("customer-fields@example.com");
        const orderId = await createOrder(token);

        // retrieveCustomer in src/lib/data/customer.ts
        const { data } = await get(
          "/store/customers/me?fields=%2Borders.id,%2Borders.is_draft_order",
          token
        );
        expect(data.customer).toMatchObject({
          email: "customer-fields@example.com",
          has_account: true,
          addresses: [],
          orders: [{ id: orderId, is_draft_order: false }],
        });
      });
    });

    describe("password change", () => {
      const path = "/store/customers/me/password";
      const email = "customer@example.com";
      const newPassword = "even-more-secret";

      it("changes the password", async () => {
        const token = await createCustomer(email);
        const res = await post(
          path,
          { current_password: PASSWORD, new_password: newPassword },
          token
        );

        expect(res.status).toBe(200);
        expect(res.data).toEqual({ success: true, token: expect.any(String) });
        expect((await login(email)).status).toBe(401);
        expect((await login(email, newPassword)).status).toBe(200);
      });

      it("rejects a wrong current password", async () => {
        const token = await createCustomer(email);
        const res = await post(
          path,
          { current_password: "wrong-password", new_password: newPassword },
          token
        );

        expect(res.status).toBe(400);
        expect(res.data.message).toBe("Current password is incorrect");
        expect((await login(email)).status).toBe(200);
      });

      it("rejects a short new password", async () => {
        const token = await createCustomer(email);
        const res = await post(
          path,
          { current_password: PASSWORD, new_password: "1234567" },
          token
        );

        expect(res.status).toBe(400);
        expect((await login(email)).status).toBe(200);
      });

      it("requires a logged-in customer", async () => {
        const res = await post(path, {
          current_password: PASSWORD,
          new_password: newPassword,
        });
        expect(res.status).toBe(401);
      });
    });

    describe("password attempt limit", () => {
      it("blocks an account after 10 wrong passwords and leaves others alone", async () => {
        const target = "limit-target@example.com";
        const other = "limit-other@example.com";
        await createCustomer(target);
        await createCustomer(other);

        for (let i = 0; i < 10; i++) {
          expect((await login(target, "wrong-password")).status).toBe(401);
        }
        expect((await login(target)).status).toBe(429);
        expect((await login(other)).status).toBe(200);
      });

      it("starts over after a successful login", async () => {
        const email = "limit-reset@example.com";
        await createCustomer(email);

        for (let round = 0; round < 2; round++) {
          for (let i = 0; i < 9; i++) await login(email, "wrong-password");
          expect((await login(email)).status).toBe(200);
        }
      });
    });

    describe("Dhaka shipping rates", () => {
      it("offers the Dhaka options only for BD-13", async () => {
        expect(amounts(await listOptions(await createCart(DHAKA)))).toEqual([80, 180]);
        for (const province of ["BD-01", CHATTOGRAM, "BD-64"]) {
          expect(amounts(await listOptions(await createCart(province)))).toEqual([130]);
        }
      });

      it.each(["bd-13", "Dhaka", ""])("offers nothing for province %p", async (province) => {
        expect(await listOptions(await createCart(province))).toEqual([]);
      });

      it("rejects a Dhaka option added directly to a cart outside Dhaka", async () => {
        const dhakaOptions = await listOptions(await createCart(DHAKA));
        const cartId = await createCart(CHATTOGRAM);

        for (const option of dhakaOptions) {
          const res = await post(`/store/carts/${cartId}/shipping-methods`, {
            option_id: option.id,
          });
          expect(res.status).toBe(400);
        }
        const { data } = await get(`/store/carts/${cartId}`);
        expect(data.cart.shipping_methods).toEqual([]);
      });

      it("drops the Dhaka option when the address moves outside Dhaka", async () => {
        const cartId = await createCart(DHAKA);
        const [option] = await listOptions(cartId);
        await post(`/store/carts/${cartId}/shipping-methods`, { option_id: option.id });

        await post(`/store/carts/${cartId}`, { shipping_address: address(CHATTOGRAM) });

        const { data } = await get(`/store/carts/${cartId}`);
        expect(data.cart.shipping_methods).toEqual([]);
      });

      it("corrects a database seeded with one country-wide zone", async () => {
        const container = getContainer();
        const service = container.resolve(Modules.FULFILLMENT);
        const zones = await service.listServiceZones();
        const outside = zones.find((z) => z.name === "Bangladesh Outside Dhaka")!;
        const dhaka = zones.find((z) => z.name === "Dhaka District")!;
        for (const option of await service.listShippingOptions({
          service_zone: { id: dhaka.id },
        })) {
          await service.updateShippingOptions(option.id, { service_zone_id: outside.id });
        }
        await service.deleteServiceZones(dhaka.id);
        await service.updateServiceZones(outside.id, {
          name: "Bangladesh All Districts",
          geo_zones: [{ type: "country", country_code: "bd" }],
        });
        expect(amounts(await listOptions(await createCart(CHATTOGRAM)))).toEqual([80, 130, 180]);

        // Twice, to check that a second run changes nothing
        await seed({ container });
        await seed({ container });

        expect(await service.listServiceZones()).toHaveLength(2);
        expect(await service.listShippingOptions()).toHaveLength(3);
        expect(amounts(await listOptions(await createCart(DHAKA)))).toEqual([80, 180]);
        expect(amounts(await listOptions(await createCart(CHATTOGRAM)))).toEqual([130]);
      });
    });
  },
});

import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  cancelOrderWorkflow,
  createOrderFulfillmentWorkflow,
  createUserAccountWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import syncLoyaltyPoints from "../../src/jobs/sync-loyalty-points";
import seed from "../../src/migration-scripts/initial-data-seed";

jest.setTimeout(240 * 1000);

const PASSWORD = "supersecret";
const PRICE = 1000;
const SETTINGS = {
  is_enabled: true,
  spend_per_point: 100,
  point_value: 2,
  min_redeem_points: 5,
  referral_points: 50,
  referral_min_order: 1000,
};

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let publishableKey: string;
    let regionId: string;
    let variantId: string;
    let adminToken: string;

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
      const me = await get("/store/customers/me", data.token);
      return { token: data.token as string, id: me.data.customer.id as string };
    };
    type Customer = Awaited<ReturnType<typeof createCustomer>>;

    const createCart = async (token?: string, quantity = 1, phone = "01711000111") => {
      const address = {
        first_name: "Rahim",
        last_name: "Uddin",
        address_1: "House 1",
        city: "Dhaka",
        province: "BD-13",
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
      return data.cart.id as string;
    };

    const complete = async (cartId: string, token?: string) => {
      const { data: options } = await get(`/store/shipping-options?cart_id=${cartId}`);
      await post(
        `/store/carts/${cartId}/shipping-methods`,
        { option_id: options.shipping_options[0].id },
        token
      );
      const { data } = await post("/store/payment-collections", { cart_id: cartId }, token);
      await post(
        `/store/payment-collections/${data.payment_collection.id}/payment-sessions`,
        { provider_id: "pp_system_default" },
        token
      );
      return post(`/store/carts/${cartId}/complete`, {}, token);
    };

    const order = async (token?: string, quantity = 1, phone?: string) => {
      const { data } = await complete(await createCart(token, quantity, phone), token);
      expect(data.type).toBe("order");
      return data.order.id as string;
    };

    const getItems = async (orderId: string, quantity: number) => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "order", fields: ["items.id"], filters: { id: orderId } });
      return data[0].items!.map((item) => ({ id: item!.id, quantity }));
    };

    const deliver = async (orderId: string, quantity = 1) => {
      const container = getContainer();
      const { result } = await createOrderFulfillmentWorkflow(container).run({
        input: { order_id: orderId, items: await getItems(orderId, quantity) },
      });
      await markOrderFulfillmentAsDeliveredWorkflow(container).run({
        input: { orderId, fulfillmentId: result.id },
      });
    };

    /** Through the admin API, like staff do it */
    const receiveReturn = async (orderId: string, quantity: number) => {
      const admin = (path: string, body: unknown = {}) => post(path, body, adminToken);
      const [location] = await getContainer()
        .resolve(Modules.STOCK_LOCATION)
        .listStockLocations({});
      const begun = await admin("/admin/returns", {
        order_id: orderId,
        location_id: location.id,
      });
      const id = begun.data.return.id;
      await admin(`/admin/returns/${id}/request-items`, {
        items: await getItems(orderId, quantity),
      });
      await admin(`/admin/returns/${id}/request`);
      await admin(`/admin/returns/${id}/receive`);
      await admin(`/admin/returns/${id}/receive-items`, {
        items: await getItems(orderId, quantity),
      });
      const done = await admin(`/admin/returns/${id}/receive/confirm`);
      expect([done.status, done.data.message]).toEqual([200, undefined]);
    };

    const loyalty = async ({ token }: Customer) =>
      (await get("/store/customers/me/loyalty", token)).data;

    /** Events are handled in the background, so this waits for the result. */
    const expectBalance = async (customer: Customer, balance: number) => {
      for (let i = 0; i < 40; i++) {
        if ((await loyalty(customer)).balance === balance) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      expect((await loyalty(customer)).balance).toBe(balance);
    };

    const saveSettings = (settings: object) =>
      post("/admin/loyalty", { ...SETTINGS, ...settings }, adminToken);
    const givePoints = ({ id }: Customer, points: number) =>
      post(`/admin/customers/${id}/loyalty`, { points, note: "Sorry for the delay" }, adminToken);
    const redeem = ({ token }: Customer, points: unknown) =>
      post("/store/customers/me/loyalty/vouchers", { points }, token);

    beforeAll(async () => {
      const container = getContainer();
      await container
        .resolve(Modules.FULFILLMENT)
        .createShippingProfiles({ name: "Default", type: "default" });
      await seed({ container });
      const [key] = await container.resolve(Modules.API_KEY).listApiKeys({ type: "publishable" });
      publishableKey = key.token;
      const [region] = await container.resolve(Modules.REGION).listRegions({ currency_code: "bdt" });
      regionId = region.id;
      const { data: variants } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "product_variant",
        fields: ["id", "price_set.id"],
        pagination: { take: 1 },
      });
      variantId = variants[0].id;
      // One plain price, without the sales of the sample data
      const pricing = container.resolve(Modules.PRICING);
      const lists = await pricing.listPriceLists({});
      await pricing.deletePriceLists(lists.map(({ id }) => id));
      await pricing.updatePriceSets(variants[0].price_set!.id, {
        prices: [{ amount: PRICE, currency_code: "bdt" }],
      });

      const credentials = { email: "admin@example.com", password: PASSWORD };
      const { data } = await post("/auth/user/emailpass/register", credentials);
      const { auth_identity_id } = JSON.parse(atob(data.token.split(".")[1]));
      await createUserAccountWorkflow(container).run({
        input: {
          authIdentityId: auth_identity_id,
          userData: { email: credentials.email },
        },
      });
      adminToken = (await post("/auth/user/emailpass", credentials)).data.token;
      expect((await saveSettings({})).status).toBe(200);
    });

    it("gives points once when an order is delivered, and takes them back for a return", async () => {
      const buyer = await createCustomer("buyer@example.com");
      const id = await order(buyer.token, 3);
      await syncLoyaltyPoints(getContainer());
      expect((await loyalty(buyer)).balance).toBe(0);

      await deliver(id, 3);
      await expectBalance(buyer, 30);
      await Promise.all([1, 2].map(() => syncLoyaltyPoints(getContainer())));
      await expectBalance(buyer, 30);

      await saveSettings({ spend_per_point: 10 });
      await receiveReturn(id, 1);
      await expectBalance(buyer, 20);
      await syncLoyaltyPoints(getContainer());

      const { entries } = await loyalty(buyer);
      expect(entries.map((e: { type: string; points: number }) => [e.type, e.points])).toEqual([
        ["earned", -10],
        ["earned", 30],
      ]);
      expect(entries[0].order_display_id).toEqual(expect.any(Number));
    });

    it("gives nothing when it's off, for earlier orders, and to guests", async () => {
      const buyer = await createCustomer("buyer@example.com");
      await saveSettings({ is_enabled: false });
      const early = await order(buyer.token);
      expect((await redeem(buyer, 5)).status).toBe(400);
      await saveSettings({});
      await deliver(early);
      await deliver(await order());
      await syncLoyaltyPoints(getContainer());

      expect((await loyalty(buyer)).balance).toBe(0);
      const { rows } = await getContainer()
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw("select id from loyalty_entry");
      expect(rows).toEqual([]);
    });

    it("never spends the same points twice", async () => {
      const buyer = await createCustomer("buyer@example.com");
      await givePoints(buyer, 10);

      const answers = await Promise.all([1, 2, 3].map(() => redeem(buyer, 10)));
      expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
      const { balance, vouchers } = await loyalty(buyer);
      expect(balance).toBe(0);
      expect(vouchers).toEqual([
        { code: expect.stringMatching(/^PTS-/), amount: 20, currency_code: "bdt" },
      ]);

      await givePoints(buyer, 10);
      for (const points of [4, 11, 5.5, -5, 0, "5"]) {
        expect((await redeem(buyer, points)).status).toBe(400);
      }
      expect((await loyalty(buyer)).balance).toBe(10);
    });

    it("makes a voucher that works once, only for its owner, and not for guests", async () => {
      const [owner, other] = [
        await createCustomer("owner@example.com"),
        await createCustomer("other@example.com"),
      ];
      await givePoints(owner, 50);
      const { code } = (await redeem(owner, 50)).data.voucher;
      const apply = async (token?: string) => {
        const cartId = await createCart(token);
        const res = await post(`/store/carts/${cartId}/promotions`, { promo_codes: [code] }, token);
        return { cartId, discount: res.data.cart?.discount_total ?? 0 };
      };

      expect((await apply(other.token)).discount).toBe(0);
      expect((await apply()).discount).toBe(0);

      const first = await apply(owner.token);
      const second = await apply(owner.token);
      expect([first.discount, second.discount]).toEqual([100, 100]);
      expect((await complete(first.cartId, owner.token)).data.type).toBe("order");
      const again = await complete(second.cartId, owner.token);
      if (again.data.type === "order") expect(again.data.order.discount_total).toBe(0);
      expect((await apply(owner.token)).discount).toBe(0);
      expect((await loyalty(owner)).vouchers).toEqual([]);
    });

    it("earns on the price after the voucher, and gives points back once after a cancellation", async () => {
      const buyer = await createCustomer("buyer@example.com");
      await givePoints(buyer, 50);
      const { code } = (await redeem(buyer, 50)).data.voucher;
      const cartId = await createCart(buyer.token, 2);
      await post(`/store/carts/${cartId}/promotions`, { promo_codes: [code] }, buyer.token);
      const { data } = await complete(cartId, buyer.token);

      await cancelOrderWorkflow(getContainer()).run({ input: { order_id: data.order.id } });
      await expectBalance(buyer, 50);
      await syncLoyaltyPoints(getContainer());
      await syncLoyaltyPoints(getContainer());
      const { balance, entries } = await loyalty(buyer);
      expect(balance).toBe(50);
      expect(entries[0]).toMatchObject({ type: "voucher_returned", points: 50 });

      const next = (await redeem(buyer, 50)).data.voucher.code;
      const nextCart = await createCart(buyer.token, 2);
      await post(`/store/carts/${nextCart}/promotions`, { promo_codes: [next] }, buyer.token);
      await deliver((await complete(nextCart, buyer.token)).data.order.id, 2);
      await expectBalance(buyer, 19);
    });

    describe("referrals", () => {
      const invite = async (referrer: Customer, friend: Customer) =>
        post(
          "/store/customers/me/loyalty/referral",
          { code: (await loyalty(referrer)).referral.code.toLowerCase() },
          friend.token
        );

      it("pays both once, for the friend's first big enough order, and takes it back", async () => {
        const referrer = await createCustomer("referrer@example.com");
        const friend = await createCustomer("friend@example.com");
        expect((await loyalty(friend)).can_add_referral).toBe(true);
        expect((await invite(referrer, friend)).data).toEqual({ success: true });
        expect((await invite(referrer, friend)).status).toBe(400);
        expect((await loyalty(friend)).can_add_referral).toBe(false);

        await saveSettings({ referral_min_order: PRICE + 1 });
        await deliver(await order(friend.token, 1, "01811000222"));
        await expectBalance(friend, 10);
        await expectBalance(referrer, 0);

        await saveSettings({});
        const rewarded = await order(friend.token, 1, "01811000222");
        await deliver(rewarded);
        await expectBalance(friend, 70);
        await expectBalance(referrer, 50);
        await deliver(await order(friend.token, 1, "01811000222"));
        await expectBalance(friend, 80);
        expect((await loyalty(referrer)).referral).toMatchObject({ friends: 1, rewarded: 1 });

        await receiveReturn(rewarded, 1);
        await expectBalance(friend, 20);
        await expectBalance(referrer, 0);
      });

      it("doesn't pay for a second account with a known phone number", async () => {
        const referrer = await createCustomer("referrer@example.com");
        await order(referrer.token, 1, "01711000111");
        const friend = await createCustomer("second@example.com");
        await invite(referrer, friend);
        await deliver(await order(friend.token, 1, "+880 1711-000111"));
        await expectBalance(friend, 10);
        expect((await loyalty(referrer)).balance).toBe(0);
      });

      it("refuses your own code, unknown codes, old customers and inviting each other", async () => {
        const [a, b] = [await createCustomer("a@example.com"), await createCustomer("b@example.com")];
        expect((await invite(a, a)).status).toBe(400);
        const unknown = await post(
          "/store/customers/me/loyalty/referral",
          { code: "NOBODY22" },
          a.token
        );
        expect(unknown.status).toBe(400);
        expect((await invite(a, b)).status).toBe(200);
        expect((await invite(b, a)).status).toBe(400);

        const old = await createCustomer("old@example.com");
        await deliver(await order(old.token, 1, "01911000333"));
        expect((await invite(a, old)).status).toBe(400);
      });
    });

    it("keeps settings and corrections for staff only, and shows everyone the rules", async () => {
      const buyer = await createCustomer("buyer@example.com");
      const path = `/admin/customers/${buyer.id}/loyalty`;
      expect((await get("/store/customers/me/loyalty")).status).toBe(401);
      for (const token of [undefined, buyer.token]) {
        expect((await post("/admin/loyalty", SETTINGS, token)).status).toBe(401);
        expect((await post(path, { points: 5, note: "x" }, token)).status).toBe(401);
      }
      expect((await post(path, { points: 5, note: " " }, adminToken)).status).toBe(400);
      expect((await post(path, { points: 5, note: "Gift" }, adminToken)).data).toMatchObject({
        balance: 5,
        entries: [{ type: "adjusted", points: 5, note: "Gift" }],
      });
      expect((await saveSettings({ spend_per_point: 0 })).status).toBe(400);
      expect((await get("/store/loyalty")).data).toEqual({
        program: { ...SETTINGS, currency_code: "bdt" },
      });
    });
  },
});
